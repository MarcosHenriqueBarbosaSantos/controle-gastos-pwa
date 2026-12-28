// v407: treino, corpo e metas. Contas feitas à mão, semana equilibrada, carga que sobe e desce de verdade, nada feito se perde.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import * as T from "../js/treino.js";
import * as SA from "../js/saude.js";
import * as PL from "../js/plano.js";
const P = (o = {}) => SA.limpaPerfil({ sexo: "m", idade: 28, peso: 80, altura: 178, objetivo: "ganhar", nivel: "medio", dias: 4, tempo: 40, local: "academia", ...o });
const vida = readFileSync(new URL("../js/vida.js", import.meta.url), "utf8");

test("seis perfis: a meta bate com a conta feita à mão (Mifflin-St Jeor)", () => {
  const m = (o) => { const x = SA.metaDoDia(P(o)); return [x.kcal, x.prot, x.motivo]; };
  assert.deepEqual(m({}), [2950, 135, ""]);                                                                 // 1777,5 × 1,5 × 1,1 = 2933; 80 × 1,7 = 136
  assert.deepEqual(m({ sexo: "f", idade: 35, peso: 72, altura: 162, objetivo: "perder", dias: 3 }), [1600, 130, ""]);   // 1396,5 × 1,4 = 1955, menos 18%
  assert.deepEqual(m({ idade: 45, peso: 85, altura: 175, objetivo: "manter", dias: 2 }), [2400, 115, ""]);   // 1723,75 × 1,4 = 2413
  assert.deepEqual(m({ sexo: "f", idade: 25, peso: 50, altura: 165, dias: 3 }), [1900, 85, "magro"]);        // 1245 × 1,4 × 1,1 = 1918
  assert.deepEqual(m({ idade: 16, peso: 60, altura: 172 }), [0, 0, "menor"]);
  assert.deepEqual(m({ sexo: "f", idade: 50, peso: 78, altura: 160, objetivo: "perder", dias: 3, dores: ["joelho", "coluna"] }), [1550, 125, ""]);   // proteína sobre 69 kg, o peso de referência
});

const semana = (pl) => { const v = {}; for (const d of pl.dias) for (const x of d.ex) { const g = T.NOME_GRUPO[T.exercicio(x.id).g]; v[g] = (v[g] || 0) + x.series; } return v; };
test("ganhar músculo na academia: peito e costas equilibrados, bíceps e tríceps na semana, barriga nunca acima do peito", () => {
  for (const nivel of ["novo", "medio", "forte"]) for (const dias of [4, 5, 6]) for (const tempo of [40, 60]) {
    const pl = T.montaTreino(P({ nivel, dias, tempo })), v = semana(pl), ids = pl.dias.flatMap((d) => d.ex.map((x) => x.id)), onde = `${nivel} ${dias} dias ${tempo} min ${JSON.stringify(v)}`;
    assert.ok(Math.abs(v.Peito - v.Costas) <= 4, onde); assert.ok(v.Barriga <= v.Peito + 2, onde); assert.ok(v.Pernas <= 18, onde);
    assert.ok(ids.some((x) => x.startsWith("rosca")) && ids.some((x) => x.startsWith("triceps")), onde);
    for (const d of pl.dias) assert.equal(new Set(d.ex.map((x) => x.id)).size, d.ex.length);
    const cima = pl.dias.filter((d) => d.foco.startsWith("Peito")).map((d) => d.dia); assert.ok(cima.every((d, i) => !i || d - cima[i - 1] >= 2), "o mesmo músculo em dois dias seguidos");
  }
});
test("treino novo traz exercícios diferentes na maior parte", () => {
  const p = P(), a = T.montaTreino(p), b = T.montaTreino(p, a), ids = (x) => new Set(x.dias.flatMap((d) => d.ex.map((y) => y.id))), novos = [...ids(b)].filter((x) => !ids(a).has(x));
  assert.ok(novos.length >= ids(b).size * 0.6, novos.join());
  const n = P({ nivel: "novo" }), c = T.montaTreino(n, T.montaTreino(n)); for (const x of ids(c)) assert.ok(!["bulgaro", "stiff-barra", "remada-barra", "flexao-descida"].includes(x), x);
});
test("carga: halter pesado anda de 2 em 2, baixar baixa mesmo, e sem peso continua subindo", () => {
  const p = P(), px = (id, s, min = 8, max = 12) => T.proxima([{ data: "2026-12-01", ex: [{ id, s }] }], { id, series: s.length, min, max }, p, "2026-12-03");
  assert.equal(px("rosca", [[8, 12], [8, 12]]).carga, 9); assert.equal(px("supino-halter", [[12, 12], [12, 12]]).carga, 14); assert.equal(px("supino-halter", [[11, 12], [11, 12]]).carga, 12);
  for (const [id, c] of [["rosca", 4], ["triceps-corda", 10], ["leg-press", 20], ["supino-halter", 12]]) assert.ok(px(id, [[c, 4], [c, 5]]).carga < c, id);
  assert.match(px("triceps-corda", [[2.5, 4], [2.5, 4]]).nota, /mais leve/);
  assert.equal(px("panturrilha", [[0, 12], [0, 12]]).alvo, 14); assert.equal(px("panturrilha", [[0, 18], [0, 18]]).alvo, 20); assert.match(px("panturrilha", [[0, 30], [0, 32]]).nota, /mais difícil/);
});
test("mudar o treino no meio guarda as séries já feitas", () => {
  const plano = T.montaTreino(P()), id = plano.dias[0].ex[0].id, a = { i: 0, ini: 1e12, ult: 1e12 + 6e5, s: { [id]: [[30, 10], [30, 9]] } }, f = T.parteFeita(plano, a, () => "2026-12-28");
  assert.deepEqual([f.data, f.min, f.ex], ["2026-12-28", 10, [{ id, s: [[30, 10], [30, 9]] }]]); assert.equal(T.parteFeita(plano, { ...a, s: {} }, () => ""), null); assert.equal(T.parteFeita(plano, null, () => ""), null);
  assert.equal(T.limpaTreinos({ plano, feitos: [f] }).feitos.length, 1);
  assert.ok(!/desde: hoje\(\) \}, andando: null \}\)/.test(vida.replace(/if \(\$\("vdNovo"\)\)[^\n]+/, "")), "algum caminho ainda joga fora o treino pela metade");
});
test("peso: aparece em Corpo, e apagar a medida errada devolve a conta de antes", () => {
  assert.match(vida, /\$\{pesoAgora\(o\)\}/);
  const m1 = { data: "2026-12-01", peso: 80, gordura: 0 }, m2 = { data: "2026-12-08", peso: 180, gordura: 30 }, p = P({ peso: 180, gordura: 30 });
  const v = SA.semAMedida(p, [m1, m2], [m1]); assert.deepEqual([v.peso, v.gordura], [80, 0]);
  assert.equal(SA.semAMedida(p, [m1, m2], [m2]).peso, 180); assert.equal(SA.semAMedida(p, [m2], []).peso, 180);
  const s = SA.semCorpo(P({ semAp: ["hack"] })); assert.deepEqual([s.peso, s.idade, s.local, s.dias, s.semAp], [0, 0, "academia", 4, ["hack"]]);
});
test("quem precisa de profissional não vê o campo do peso desejado, que seria ignorado", () => { assert.equal(PL.limitesDoAlvo(P({ idade: 16 })), null); assert.match(vida, /!PL\.limitesDoAlvo\(p\) \? ""/); });
