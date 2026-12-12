import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { corteDoApp, diaDeTrabalho, diaDoApp, horasPorDia, horasPorDiaDosTurnos, mesmoDiaDeTrabalho, inicioDoDia } from "../js/dia.js";
import { duracaoMs } from "../js/motorista.js";

const L = (a, m, d, h = 0, mi = 0) => new Date(a, m - 1, d, h, mi).getTime();   // hora local do aparelho
const H = 3600000;

test("corte: Uber 4h, 99/inDrive/outros meia-noite", () => {
  assert.equal(corteDoApp("uber"), 4);
  assert.equal(corteDoApp("Uber"), 4);
  for (const a of ["99", "indrive", "ifood", "", undefined]) assert.equal(corteDoApp(a), 0);
});

test("dia de trabalho: 03:59 ainda é o dia anterior, 04:00 já é o novo", () => {
  assert.equal(diaDeTrabalho(L(2026, 11, 10, 3, 59)), "2026-11-09");
  assert.equal(diaDeTrabalho(L(2026, 11, 10, 4, 0)), "2026-11-10");
  assert.equal(diaDeTrabalho(L(2026, 11, 10, 0, 0)), "2026-11-09");
  assert.equal(diaDeTrabalho(L(2026, 11, 10, 23, 59)), "2026-11-10");
  assert.equal(diaDeTrabalho(L(2026, 3, 1, 2, 0)), "2026-02-28");   // vira o mês
  assert.equal(diaDeTrabalho(L(2027, 1, 1, 1, 0)), "2026-12-31");   // vira o ano
});

test("Uber: ganho às 02:00 de terça conta como segunda", () => {
  const terca2h = L(2026, 11, 10, 2, 0);   // 10/11/2026 é terça
  assert.equal(diaDoApp("uber", terca2h), "2026-11-09");
  assert.equal(diaDoApp("99", terca2h), "2026-11-10");
});

test("99 e inDrive: 23:59 e 00:00 são dias diferentes", () => {
  assert.equal(diaDoApp("99", L(2026, 11, 9, 23, 59)), "2026-11-09");
  assert.equal(diaDoApp("99", L(2026, 11, 10, 0, 0)), "2026-11-10");
  assert.equal(diaDoApp("indrive", L(2026, 11, 10, 3, 59)), "2026-11-10");
  assert.equal(diaDoApp("uber", L(2026, 11, 10, 3, 59)), "2026-11-09");
});

test("mesmoDiaDeTrabalho", () => {
  assert.ok(mesmoDiaDeTrabalho(L(2026, 11, 9, 22), L(2026, 11, 10, 3, 59)));
  assert.ok(!mesmoDiaDeTrabalho(L(2026, 11, 10, 3, 59), L(2026, 11, 10, 4, 0)));
});

test("jornada 22:00 às 05:00 é dividida: 6h num dia e 1h no outro", () => {
  const r = horasPorDia({ ini: L(2026, 11, 9, 22), fim: L(2026, 11, 10, 5), pausado: 0 });
  assert.deepEqual(r, [{ dia: "2026-11-09", ms: 6 * H }, { dia: "2026-11-10", ms: 1 * H }]);
});

test("jornada dentro de um dia de trabalho não divide (inclusive passando da meia-noite)", () => {
  const r = horasPorDia({ ini: L(2026, 11, 9, 20), fim: L(2026, 11, 10, 2), pausado: 0 });
  assert.deepEqual(r, [{ dia: "2026-11-09", ms: 6 * H }]);
});

test("pausa de uma jornada que cruza o corte: desconta proporcionalmente e a soma bate com duracaoMs", () => {
  const t = { ini: L(2026, 11, 9, 22), fim: L(2026, 11, 10, 5), pausado: 70 * 60000 };   // 7h, 1h10 parado
  const r = horasPorDia(t);
  assert.equal(r.length, 2);
  assert.equal(r.reduce((s, x) => s + x.ms, 0), duracaoMs(t));
  assert.equal(r[0].ms, Math.round((6 * H * (5 * H + 50 * 60000)) / (7 * H)));   // 6/7 de 5h50
  assert.ok(r[0].ms > r[1].ms);
});

test("pausa maior que a jornada não dá horas negativas", () => {
  const r = horasPorDia({ ini: L(2026, 11, 9, 22), fim: L(2026, 11, 10, 5), pausado: 99 * H });
  assert.equal(r.reduce((s, x) => s + x.ms, 0), 0);
  assert.ok(r.every((x) => x.ms >= 0));
});

test("turno ainda aberto usa o agora e desconta a pausa em andamento", () => {
  const ini = L(2026, 11, 9, 23), agora = L(2026, 11, 10, 5);
  const aberto = { ini, pausado: 0 };
  assert.deepEqual(horasPorDia(aberto, agora), [{ dia: "2026-11-09", ms: 5 * H }, { dia: "2026-11-10", ms: 1 * H }]);
  const pausado = { ini, pausado: 0, pausaIni: L(2026, 11, 10, 4) };   // parado há 1h
  const r = horasPorDia(pausado, agora);
  assert.equal(r.reduce((s, x) => s + x.ms, 0), 5 * H);
  assert.equal(r.reduce((s, x) => s + x.ms, 0), duracaoMs({ ini, pausado: 0, fim: null }, agora) - H);
  assert.deepEqual(horasPorDia({ ini: L(2026, 11, 9, 23), fim: undefined }, L(2026, 11, 9, 23)), []);   // recém-aberto
});

test("turno sem início ou com fim antes do início não quebra", () => {
  assert.deepEqual(horasPorDia(null), []);
  assert.deepEqual(horasPorDia({}), []);
  assert.deepEqual(horasPorDia({ ini: L(2026, 11, 9, 10), fim: L(2026, 11, 9, 9) }), []);
});

test("dois turnos no mesmo dia de trabalho somam como um dia só (celular travou)", () => {
  const a = { ini: L(2026, 11, 9, 8), fim: L(2026, 11, 9, 12), pausado: 0 };
  const b = { ini: L(2026, 11, 9, 18), fim: L(2026, 11, 10, 3), pausado: 30 * 60000 };   // 8h30 úteis, tudo no dia 09
  const por = horasPorDiaDosTurnos([a, b]);
  assert.equal(por.size, 1);
  assert.equal(por.get("2026-11-09"), 4 * H + 8.5 * H);
  // um turno que passa das 04:00 do dia seguinte soma no dia certo
  const c = { ini: L(2026, 11, 10, 3), fim: L(2026, 11, 10, 6), pausado: 0 };
  const por2 = horasPorDiaDosTurnos([a, b, c]);
  assert.equal(por2.get("2026-11-09"), 4 * H + 8.5 * H + 1 * H);
  assert.equal(por2.get("2026-11-10"), 2 * H);
});

test("inicioDoDia devolve as 04:00 locais", () => {
  assert.equal(inicioDoDia("2026-11-10"), L(2026, 11, 10, 4));
  assert.equal(inicioDoDia("2026-11-10", 0), L(2026, 11, 10, 0));
});

test("horário de verão (aparelho em Nova York) não quebra o corte nem a divisão", () => {
  const script = `
    import { diaDeTrabalho, horasPorDia } from "./js/dia.js";
    const out = {};
    out.antes = diaDeTrabalho(new Date(2026, 2, 8, 3, 59).getTime());   // dia da troca (02:00 vira 03:00)
    out.depois = diaDeTrabalho(new Date(2026, 2, 8, 4, 0).getTime());
    const ini = new Date(2026, 2, 8, 0, 0).getTime(), fim = new Date(2026, 2, 8, 6, 0).getTime();   // 5h reais
    out.horas = horasPorDia({ ini, fim, pausado: 0 });
    const ini2 = new Date(2026, 10, 1, 0, 0).getTime(), fim2 = new Date(2026, 10, 1, 6, 0).getTime();   // fim do horário de verão: 7h reais
    out.volta = horasPorDia({ ini: ini2, fim: fim2, pausado: 0 });
    console.log(JSON.stringify(out));`;
  const r = spawnSync(process.execPath, ["--input-type=module", "-e", script], { env: { ...process.env, TZ: "America/New_York" }, cwd: new URL("..", import.meta.url).pathname, encoding: "utf8" });
  assert.equal(r.status, 0, r.stderr);
  const o = JSON.parse(r.stdout);
  assert.equal(o.antes, "2026-03-07");
  assert.equal(o.depois, "2026-03-08");
  assert.deepEqual(o.horas, [{ dia: "2026-03-07", ms: 3 * H }, { dia: "2026-03-08", ms: 2 * H }]);
  assert.deepEqual(o.volta, [{ dia: "2026-10-31", ms: 5 * H }, { dia: "2026-11-01", ms: 2 * H }]);
});
