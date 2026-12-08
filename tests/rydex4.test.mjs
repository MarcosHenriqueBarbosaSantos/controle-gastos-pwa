import test from "node:test";
import assert from "node:assert/strict";
import { linhaDoTurno, paradasDaTrilha, tempoDoTurno } from "../js/mapa.js";
import { curvaDoFaturamento, painelDoPeriodo } from "../js/motorista.js";
import { ondeFica, eventosNoMapa } from "../js/eventos.js";

const min = 60000, ini = new Date(2026, 11, 2, 12, 0).getTime();
// 12h00 sai, anda 10 min, fica parado 30 min, anda mais 20; some o sinal 40 min; volta e anda 10 min
const pts = [
  { t: ini, lat: -23.50, lng: -46.60 },
  { t: ini + 5 * min, lat: -23.51, lng: -46.61 },
  { t: ini + 10 * min, lat: -23.52, lng: -46.62 },
  { t: ini + 25 * min, lat: -23.52005, lng: -46.62005 },
  { t: ini + 40 * min, lat: -23.52010, lng: -46.62 },
  { t: ini + 50 * min, lat: -23.54, lng: -46.64 },
  { t: ini + 60 * min, lat: -23.56, lng: -46.66 },
  { t: ini + 100 * min, lat: -23.57, lng: -46.67 },
  { t: ini + 110 * min, lat: -23.58, lng: -46.68 },
];

test("linha do turno: trechos rodando, parado e sem sinal, cobrindo a faixa inteira", () => {
  const par = paradasDaTrilha(pts), l = linhaDoTurno(pts, par);
  assert.equal(par.length, 1);
  assert.deepEqual(l.trechos.map((x) => x.tipo), ["rodando", "parado", "rodando", "sem", "rodando"]);
  assert.equal(l.trechos[0].x, 0);
  const soma = l.trechos.reduce((s, x) => s + x.w, 0);
  assert.ok(Math.abs(soma - 100) < 0.5, `soma ${soma}`);
  assert.equal(l.trechos[1].de, ini + 10 * min); assert.equal(l.trechos[1].ate, ini + 40 * min);
});
test("linha do turno: o tempo parado e a parte dele batem com tempoDoTurno (o mesmo número da tela do mapa)", () => {
  const par = paradasDaTrilha(pts), l = linhaDoTurno(pts, par), t = tempoDoTurno(pts, par);
  assert.equal(l.parado, t.parado); assert.equal(l.ms, t.ms); assert.equal(l.pct, t.pct);
  assert.equal(l.parado, 30 * min); assert.equal(l.pct, 43);   // 30 de 70 minutos com sinal
});
test("linha do turno: começo e fim da jornada antes e depois do GPS viram trecho sem sinal; horas cheias como marcas", () => {
  const l = linhaDoTurno(pts, [], { de: ini - 30 * min, ate: ini + 150 * min });
  assert.equal(l.trechos[0].tipo, "sem"); assert.equal(l.trechos.at(-1).tipo, "sem");
  assert.equal(l.de, ini - 30 * min); assert.equal(l.ate, ini + 150 * min);
  assert.deepEqual(l.marcas.map((m) => m.h), [12, 13, 14]);
  assert.ok(l.marcas.every((m) => m.x > 0 && m.x < 100));
});
test("linha do turno: sem trajeto não há linha", () => {
  assert.equal(linhaDoTurno([], []), null);
  assert.equal(linhaDoTurno([{ t: ini, lat: 0, lng: 0 }], []), null);
});

const dia = (d, h, dur, uber) => { const t = new Date(2026, 11, d, h, 0).getTime(); return { id: `${d}-${h}`, ini: t, fim: t + dur * 3600000, apps: { uber } }; };
const turnos = [dia(1, 8, 4, 100), dia(2, 18, 5, 150.5), dia(3, 7, 3, 80), dia(3, 14, 3, 120.25), dia(24, 9, 2, 50)];

test("curva do faturamento: o último ponto é o faturamento do painel, em Hoje, Semana e Mês", () => {
  for (const per of ["dia", "semana", "mes"]) {
    const c = curvaDoFaturamento(turnos, per, "2026-12-03"), p = painelDoPeriodo(turnos, per, "2026-12-03", {});
    assert.equal(c.total, p.faturamento, per); assert.equal(c.pts.at(-1).v, p.faturamento, per);
    assert.equal(c.pts[0].v, 0); assert.ok(c.pts.every((x, i) => i === 0 || (x.x >= c.pts[i - 1].x && x.v >= c.pts[i - 1].v)), `${per} sempre sobe`);
  }
});
test("curva do faturamento: Hoje sobe durante cada jornada e fica parada entre elas", () => {
  const c = curvaDoFaturamento(turnos, "dia", "2026-12-03");
  // 7h às 10h sobe até 80; parada até 14h; sobe até 200,25 às 17h
  assert.deepEqual(c.pts.map((x) => x.v), [0, 80, 80, 200.25]);
  assert.equal(c.pts.at(-1).x, 1); assert.ok(Math.abs(c.pts[2].x - 0.7) < 1e-9);
});
test("curva do faturamento: na semana, só até hoje; sem ganho, nada", () => {
  const c = curvaDoFaturamento(turnos, "semana", "2026-12-03");   // semana de 30/11 a 06/12
  assert.equal(c.pts.length, 5); assert.ok(Math.abs(c.pts.at(-1).x - 4 / 7) < 1e-9);
  assert.equal(curvaDoFaturamento(turnos, "dia", "2026-12-05"), null);
  assert.equal(curvaDoFaturamento([], "mes", "2026-12-05"), null);
});

test("eventos no mapa: o local conhecido vira ponto; sem local conhecido, fica fora", () => {
  assert.deepEqual(ondeFica({ local: "Allianz Parque - Av. Francisco Matarazzo, 1705" }), { lat: -23.5275, lng: -46.6783 });
  assert.ok(ondeFica({ nome: "Corinthians x Santos", local: "Neo Química Arena" }));
  assert.equal(ondeFica({ nome: "Festa na casa do Zé", local: "Rua das Flores, 10" }), null);
  assert.equal(ondeFica({ nome: "Show audiovisual", local: "" }), null);   // "audio" só como palavra inteira
});
test("eventos no mapa: só os de hoje que ainda valem, do mais perto para o mais longe, com a distância", () => {
  const ev = [
    { nome: "Jogo", local: "Neo Química Arena", data: "2026-12-02", ini: "19:30", fim: "21:30", fimDia: "2026-12-02" },
    { nome: "Show", local: "Allianz Parque", data: "2026-12-02", ini: "21:00", fim: "00:30", fimDia: "2026-12-03" },
    { nome: "Feira amanhã", local: "Expo Center Norte", data: "2026-12-03", ini: "10:00", fim: "18:00", fimDia: "2026-12-03" },
    { nome: "Já acabou", local: "Pacaembu", data: "2026-12-02", ini: "08:00", fim: "10:00", fimDia: "2026-12-02" },
    { nome: "Sem lugar", local: "Rua X", data: "2026-12-02", ini: "20:00", fim: null, fimDia: "2026-12-02" },
  ];
  const l = eventosNoMapa(ev, "2026-12-02", "18:00", { lat: -23.5270, lng: -46.6780 });   // perto do Allianz
  assert.deepEqual(l.map((e) => e.nome), ["Show", "Jogo"]);
  assert.ok(l[0].km < 1); assert.ok(l[1].km > 15 && l[1].km < 25, `km ${l[1].km}`);
  assert.equal(eventosNoMapa(ev, "2026-12-02", "18:00")[0].km, null);
});
