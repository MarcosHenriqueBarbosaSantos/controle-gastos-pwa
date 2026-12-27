// Trocas de exercício, aparelho que falta, treino do dia marcado e tempo de verdade.
import test from "node:test";
import assert from "node:assert/strict";
import * as T from "../js/treino.js";
import { MAIS, AP, TROCAS, trocasDe, APARELHOS } from "../js/trocas.js";
import { limpaPerfil } from "../js/saude.js";
const P = (o) => limpaPerfil({ local: "academia", nivel: "medio", dias: 3, tempo: 40, ...o });

test("cada exercício tem ao menos 4 trocas na academia e em casa, todas possíveis", () => {
  assert.equal(new Set(T.TODOS.map((e) => e.id)).size, T.TODOS.length); assert.ok(MAIS.length >= 80);
  for (const e of T.TODOS) { assert.ok(AP[e.id], e.id); assert.ok(T.POSES[e.des], e.id);
    for (const local of ["academia", "casa"]) if (e.onde.includes(local[0]) && (local === "academia" || !e.eq)) { const l = trocasDe(e.id, P({ local }), T.exercicio).serve; assert.ok(l.length >= 4, `${e.id} ${local} ${l.length}`); assert.ok(!l.some((x) => x.id === e.id)); } }
  for (const l of Object.values(TROCAS)) for (const id of l) assert.ok(T.exercicio(id), id);
});
test("o que a academia não tem some do treino, das trocas e do próximo treino montado", () => {
  const p = P({ nivel: "novo", semAp: ["leg press", "nada disso"] }); assert.deepEqual(p.semAp, ["leg press"]); assert.ok(APARELHOS.includes("hack") && !APARELHOS.includes("corpo"));
  const antes = T.montaTreino(P({ nivel: "novo" })), r = T.trocaSo(antes, p, (e) => AP[e.id] === "leg press"), usa = (pl) => pl.dias.some((d) => d.ex.some((x) => AP[x.id] === "leg press"));
  assert.ok(usa(antes)); assert.ok(r.n > 0); assert.equal(usa(r.plano), false); assert.equal(usa(T.montaTreino(p)), false); assert.equal(r.plano.dias.length, antes.dias.length);
  for (const d of r.plano.dias) assert.equal(new Set(d.ex.map((x) => x.id)).size, d.ex.length);
});
test("dor nova troca só o que força o lugar; mudar o tempo não troca o que a pessoa escolheu", () => {
  const pl = T.montaTreino(P({ nivel: "forte" })), p = P({ nivel: "forte", dores: ["ombro"] }), r = T.trocaSo(pl, p, (e) => e.dor.includes("ombro"));
  pl.dias.forEach((d, i) => d.ex.forEach((x, j) => { if (!T.exercicio(x.id).dor.includes("ombro")) assert.equal(r.plano.dias[i].ex[j].id, x.id); }));
  const menos = T.mudaTempo(pl, P({ nivel: "forte", tempo: 20 })), mais = T.mudaTempo(pl, P({ nivel: "forte", tempo: 60 }));
  pl.dias.forEach((d, i) => { assert.ok(menos.dias[i].ex.length < d.ex.length); assert.ok(menos.dias[i].ex.every((x) => d.ex.some((y) => y.id === x.id))); assert.ok(d.ex.every((x) => mais.dias[i].ex.some((y) => y.id === x.id))); });
});
test("o treino do dia segue o dia marcado", () => {
  const pl = { dias: [{ dia: 1 }, { dia: 3 }, { dia: 5 }] };   // seg, qua, sex; 2026-12-30 é quarta
  assert.deepEqual(T.treinoMarcado(pl, [], "2026-12-30"), { i: 1, falta: 0 }); assert.deepEqual(T.treinoMarcado(pl, [{ data: "2026-12-30", i: 1 }], "2026-12-30"), { i: 2, falta: 2 });
  assert.deepEqual(T.treinoMarcado(pl, [{ data: "2026-12-29", i: 1 }], "2026-12-30"), { i: 2, falta: 2 }); assert.deepEqual(T.treinoMarcado(pl, [{ data: "2026-12-28", i: 0 }], "2027-01-02"), { i: 0, falta: 2 });
});
test("terminou outro dia: o tempo é o treinado, não 240 minutos", () => {
  const t0 = Date.parse("2026-12-28T10:00:00"), m = 60000; let a = { i: 0, ini: t0, s: {} }; a = T.andou(a, t0 + 5 * m); a = T.andou(a, t0 + 15 * m); assert.equal(T.minutosFeitos(a, t0 + 2 * 1440 * m), 15);
  a = T.andou(a, t0 + 2 * 1440 * m); a = T.andou(a, t0 + (2 * 1440 + 10) * m); assert.equal(T.minutosFeitos(a, t0 + 9e9), 25);
});
test("guardar e abrir de novo mantém a lista do treino em andamento e o foco do que foi feito", () => {
  const pl = T.montaTreino(P({})), o = T.limpaTreinos({ plano: pl, andando: { i: 0, ini: 5, ult: 9, ex: [{ id: "hack", series: 3, min: 8, max: 12 }], s: { hack: [[60, 10]] } }, feitos: [{ data: "2026-12-01", i: 0, nome: "A", foco: "Corpo todo", ex: [{ id: "hack", s: [[40, 10]] }] }, { data: "2026-12-22", i: 0, nome: "A", ex: [{ id: "hack", s: [[60, 10]] }] }] });
  assert.equal(o.andando.ex[0].id, "hack"); assert.equal(o.andando.ult, 9); assert.equal(o.feitos[0].foco, "Corpo todo"); assert.deepEqual(T.evolucao(o.feitos, "hack"), { de: 40, para: 60, semanas: 3 });
  assert.equal(T.noLugar("leg-press", { id: "hack", series: 5 }, P({})).series, 5);
});
