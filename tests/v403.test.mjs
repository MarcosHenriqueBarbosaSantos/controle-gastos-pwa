import { test } from "node:test";
import assert from "node:assert/strict";
import { limpaSaude, saudeParaCopia, juntaSaude } from "../js/copia-saude.js";
import { montaTreino } from "../js/treino.js";
import { limpaPerfil } from "../js/saude.js";
const perfil = limpaPerfil({ sexo: "f", idade: 30, altura: 165, peso: 60 }), plano = montaTreino(perfil), ex = plano.dias[0].ex[0].id;
const cheio = { perfil, plano, medidas: [{ data: "2026-12-01", peso: 60 }], feitos: [{ id: "t1", data: "2026-12-02", i: 0, nome: "A", ex: [{ id: ex, s: [[10, 20]] }] }], andando: { i: 0, ini: 5, s: {} }, comeu: [{ id: "c1", data: "2026-12-02", nome: "Ovo", kcal: 70 }], agua: { "2026-12-02": 4 }, tomou: ["2026-12-02"], vit: { metas: ["treino"], semanas: ["2026-11-30"] }, outros: [{ id: "o1", nome: "Ana", perfil, plano }] };
test("a cópia leva treino, dieta, medidas e treinos de outras pessoas; vazio não vai; treino pela metade não vai", () => {
  assert.equal(saudeParaCopia(null), null); assert.equal(saudeParaCopia({}), null);
  const c = saudeParaCopia(cheio); assert.equal(c.andando, undefined); assert.equal(c.outros[0].nome, "Ana"); assert.equal(c.plano.dias.length, plano.dias.length);
});
test("em celular novo volta tudo, e repetir não duplica", () => {
  const c = JSON.parse(JSON.stringify(saudeParaCopia(cheio))), a = juntaSaude(c, null); assert.ok(a.n >= 9);
  assert.deepEqual(a.dados.plano, limpaSaude(cheio).plano); assert.equal(a.dados.perfil.peso, 60); assert.equal(a.dados.agua["2026-12-02"], 4);
  const b = juntaSaude(c, a.dados); assert.equal(b.n, 0); assert.deepEqual(b.dados, a.dados);
});
test("o que já está no aparelho não muda", () => {
  const meu = { perfil: { ...perfil, peso: 80 }, medidas: [{ data: "2026-12-01", peso: 80 }, { data: "2026-12-10", peso: 79 }], agua: { "2026-12-02": 9 }, andando: null, vit: { metas: ["contas"] } }, r = juntaSaude(saudeParaCopia(cheio), meu).dados;
  assert.equal(r.perfil.peso, 80); assert.deepEqual(r.medidas.map((m) => m.peso), [80, 79]); assert.equal(r.agua["2026-12-02"], 9); assert.deepEqual(r.vit.metas, ["contas"]); assert.ok(r.plano); assert.equal(r.feitos.length, 1);
});
test("arquivo estragado ou com código não quebra nem entra", () => {
  for (const x of [null, 5, "x", [], { medidas: "a", feitos: [null], outros: [3], plano: { dias: 1 }, comeu: {} }]) assert.equal(juntaSaude(x, null).n, 0);
  const r = juntaSaude({ comeu: [{ id: '"><img src=x onerror=1>', data: "2026-12-02", nome: "<b>oi</b>", des: "<i>" }], outros: [{ id: "'x", nome: "<script>" }] }, null).dados; assert.ok(!/[<>'&]/.test(JSON.stringify(r)));
});
