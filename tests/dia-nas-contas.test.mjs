import test from "node:test";
import assert from "node:assert/strict";
import { fatiasDoTurno, fatiaTurnos, diaDoTurno } from "../js/dia.js";
import { resumoTurnos, ganhoPorApp, contadoNoDia, passoGanhoDeAntes, turnoDeAntes, painelDoPeriodo, ganhosPorDia, diasSemGanho, ritmoHistorico, melhorDiaDaSemana } from "../js/motorista.js";

const L = (a, m, d, h = 0, mi = 0) => new Date(a, m - 1, d, h, mi).getTime();
const H = 3600000;
const seg = "2026-11-09", ter = "2026-11-10";   // segunda e terça
const t = (o) => ({ id: "t", pausado: 0, apps: {}, viagensApp: {}, km: 0, comb: 0, viagens: 0, ...o });

test("jornada 22h às 05h: horas, km e ganhos separados por dia; a soma bate com o turno inteiro", () => {
  const j = t({ ini: L(2026, 11, 9, 22), fim: L(2026, 11, 10, 5), apps: { uber: 140, 99: 70 }, km: 140, comb: 70, viagens: 14 });
  const f = fatiasDoTurno(j);
  assert.equal(f.length, 2);
  assert.deepEqual(f.map((x) => diaDoTurno(x)), [seg, ter]);
  // lançado às 05:00 de terça: Uber (corte 04h) e 99 (meia-noite) caem os dois na terça
  assert.equal(resumoTurnos([j], seg, seg).ms, 6 * H);
  assert.equal(resumoTurnos([j], ter, ter).ms, 1 * H);
  assert.equal(resumoTurnos([j], seg, seg).km + resumoTurnos([j], ter, ter).km, 140);
  const total = resumoTurnos([j], seg, ter);
  assert.equal(total.ms, 7 * H); assert.equal(total.ganho, 210); assert.equal(total.km, 140); assert.equal(total.comb, 70); assert.equal(total.viagens, 14);
  assert.equal(total.n, 2);
});

test("jornada de 22h às 02h: o Uber das 02:00 de terça conta segunda e o 99 conta terça", () => {
  const j = t({ ini: L(2026, 11, 9, 22), fim: L(2026, 11, 10, 2), apps: { uber: 100, 99: 60 } });
  const dSeg = resumoTurnos([j], seg, seg), dTer = resumoTurnos([j], ter, ter);
  assert.equal(dSeg.ganho, 100); assert.equal(dSeg.ms, 4 * H);
  assert.equal(dTer.ganho, 60); assert.equal(dTer.ms, 0);
  assert.equal(ganhoPorApp([j], seg, seg).map((x) => x.app).join(), "uber");
  assert.equal(ganhoPorApp([j], ter, ter).map((x) => x.app).join(), "99");
  // semana e mês continuam do calendário e somam tudo
  assert.equal(resumoTurnos([j], "2026-11-09", "2026-11-15").ganho, 160);
  assert.equal(resumoTurnos([j], "2026-11-01", "2026-11-30").ganho, 160);
});

test("ganho por hora não é inflado por dia que só tem dinheiro e nenhuma hora", () => {
  const j = t({ ini: L(2026, 11, 9, 22), fim: L(2026, 11, 10, 2), apps: { uber: 100, 99: 60 } });
  const r = resumoTurnos([j], seg, ter);
  assert.equal(r.ganhoPorHora, 160 / 4); assert.equal(r.semHoras, 0);   // a mesma jornada, virando a noite: as 4 horas renderam os dois valores
  assert.equal(resumoTurnos([j], seg, seg).ganhoPorHora, 100 / 4); assert.equal(resumoTurnos([j], ter, ter).ganhoPorHora, null);   // sozinho, o dia sem horas não vira ganho por hora
  const solto = { id: "s", ini: L(2026, 11, 10, 9), fim: L(2026, 11, 10, 9), apps: { uber: 500 } }; assert.equal(resumoTurnos([j, solto], seg, ter).ganhoPorHora, 40); assert.equal(resumoTurnos([j, solto], seg, ter).semHoras, 1);
});

test("dois turnos no mesmo dia de trabalho (jornada reiniciada) somam como um dia só", () => {
  const a = t({ id: "a", ini: L(2026, 11, 9, 8), fim: L(2026, 11, 9, 12), apps: { uber: 80 }, km: 50 });
  const b = t({ id: "b", ini: L(2026, 11, 9, 18), fim: L(2026, 11, 10, 3), apps: { uber: 120 }, km: 90 });   // termina 03:00 de terça = ainda dia de segunda
  const r = resumoTurnos([a, b], seg, seg);
  assert.equal(r.ganho, 200); assert.equal(r.ms, 13 * H); assert.equal(r.km, 140);
  assert.equal(resumoTurnos([a, b], ter, ter).n, 0);
  const g = ganhosPorDia([a, b], ter, undefined, 2);
  assert.deepEqual(g.map((x) => [x.iso, x.ganho]), [[seg, 200], [ter, 0]]);
});

test("turno que não cruza nada volta igualzinho (mesmo objeto)", () => {
  const a = t({ ini: L(2026, 11, 9, 8), fim: L(2026, 11, 9, 12), apps: { uber: 80, 99: 20 } });
  assert.equal(fatiasDoTurno(a)[0], a);
  assert.deepEqual(fatiaTurnos([a]), [a]);
});

test("semana: dia de cada turno muda, mas o total da semana é o mesmo", () => {
  const dom = t({ ini: L(2026, 11, 15, 23), fim: L(2026, 11, 16, 5), apps: { uber: 90 } });   // domingo 23h à segunda 5h
  const sem1 = resumoTurnos([dom], "2026-11-09", "2026-11-15"), sem2 = resumoTurnos([dom], "2026-11-16", "2026-11-22");
  assert.equal(sem1.ms, 5 * H); assert.equal(sem2.ms, 1 * H);
  assert.equal(sem1.ganho + sem2.ganho, 90);
  assert.equal(painelDoPeriodo([dom], "mes", "2026-11-16").faturamento, 90);
});

test("'Você já ganhou algo hoje?' e a soma da bolinha usam o mesmo dia, por app", () => {
  const antes = t({ id: "x", ini: L(2026, 11, 9, 20), fim: L(2026, 11, 9, 23, 30), apps: { uber: 100, 99: 40 } });
  const agora = L(2026, 11, 10, 2, 0);   // terça 02:00: Uber ainda é segunda, 99 já é terça
  assert.deepEqual(contadoNoDia([antes], agora), { uber: 100 });
  assert.deepEqual(passoGanhoDeAntes({ turnos: [antes], agora, hoje: ter }).contado, { uber: 100 });
  // às 10h de terça: tudo de segunda ficou para trás
  assert.deepEqual(contadoNoDia([antes], L(2026, 11, 10, 10)), {});
  // pela data (compatibilidade): todos os apps comparados com a mesma data
  assert.deepEqual(contadoNoDia([antes], seg), { uber: 100, 99: 40 });
});

test("dinheiro de antes pedido às 02:00 fica no mesmo dia de trabalho da jornada", () => {
  const ini = L(2026, 11, 10, 2, 0, 0), d = turnoDeAntes({ id: "d", apps: { uber: 50, 99: 10 }, ini });
  assert.ok(d.ini < ini);
  assert.equal(diaDoTurno(d), seg);
  assert.deepEqual(contadoNoDia([d], ini + 1000), { uber: 50, 99: 10 });   // 02:00 de terça: Uber ainda é segunda e o 99 já é terça; o ganho foi lançado agora, então os dois contam hoje
  assert.deepEqual(contadoNoDia([d], ini + 1000, { antesDe: ini + 1 }), { uber: 50, 99: 10 });
  assert.deepEqual(contadoNoDia([d], ini + 26 * H), {});   // na quarta de manhã já é outro dia para os dois
  assert.deepEqual(contadoNoDia([d], ini + 12 * H), { 99: 10 });   // ao meio-dia de terça o Uber já virou de dia, o 99 ainda não
});

test("ritmo e melhor dia da semana usam o dia de trabalho", () => {
  const a = t({ id: "a", ini: L(2026, 11, 9, 22), fim: L(2026, 11, 10, 3), apps: { uber: 150 } });          // segunda
  const b = t({ id: "b", ini: L(2026, 11, 11, 22), fim: L(2026, 11, 12, 3), apps: { uber: 100 } });         // quarta
  const r = ritmoHistorico([a, b], "2026-11-12");
  assert.equal(r.dias, 2); assert.equal(r.melhorDia, 150);
  assert.equal(melhorDiaDaSemana([a, b], seg, "2026-11-15").dia, 1);   // segunda, mesmo que o fim tenha sido na terça
});

test("dias sem ganho: ganho às 02:00 do dia seguinte tira o dia de trabalho certo da lista", () => {
  const a = t({ ini: L(2026, 11, 9, 22), fim: L(2026, 11, 10, 2), apps: { uber: 100 } });
  const lista = diasSemGanho([a], "2026-11-12", 4);
  assert.ok(!lista.includes(seg)); assert.ok(lista.includes("2026-11-08"));
});

test("o 99 lançado depois da meia-noite entra no dinheiro do dia novo, mas não faz dele um 'dia rodado'", () => {
  const a = t({ ini: L(2026, 11, 9, 20), fim: L(2026, 11, 10, 1), apps: { 99: 120 } });   // segunda 20h às 01h de terça
  assert.equal(resumoTurnos([a], ter, ter).ganho, 120);   // o dinheiro é do dia do corte do 99
  assert.equal(resumoTurnos([a], seg, seg).ms, 5 * H);    // as horas ficam no dia de trabalho
  const lista = diasSemGanho([a], "2026-11-12", 4);
  assert.ok(!lista.includes(seg)); assert.ok(lista.includes(ter));   // terça ainda pede "você rodou?"
});

test("dias rodados da reserva do carro e as conquistas não contam o dia que só tem dinheiro", async () => {
  const { reservaDoCarro, trabalhoDoMotorista } = await import("../js/motorista.js");
  const a = t({ ini: L(2026, 11, 9, 20), fim: L(2026, 11, 10, 1), apps: { 99: 120 }, km: 80 });
  assert.equal(trabalhoDoMotorista([a], []).dias, 1);
});
