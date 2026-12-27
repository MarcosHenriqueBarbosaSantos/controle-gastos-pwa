/* Receber gente: prato e doces para o tanto de pessoas, e a compra dividida. Rodar: node --test tests/receber.test.mjs */
import { test } from "node:test"; import assert from "node:assert/strict";
import { limpaVisita, porcoesDaVisita, montaVisita, opcoesDaVisita, divideCompra, textoDaVisita, quantoDe, MAX_GENTE } from "../js/receber.js";
import { receitaDe, compraDetalhada, serveA } from "../js/receitas.js"; import { semCarne } from "../js/livro.js";
const V = (o) => limpaVisita(o);
test("dado estragado vira um pedido que funciona, com no máximo 40 pessoas", () => {
  assert.deepEqual(V(null), { a: 6, c: 0, doces: 1, semCarne: false, ids: [], nomes: [], leva: {} });
  const v = V({ a: 99, c: 99, doces: 9, ids: ["nada", 3], nomes: ["Ana", " Ana ", ""], leva: { xx: "Ana" } }); assert.equal(v.a + v.c, MAX_GENTE); assert.equal(v.doces, 2); assert.deepEqual(v.nomes, ["Ana"]); assert.deepEqual(v.leva, {});
  assert.equal(porcoesDaVisita(V({ a: 6, c: 4 })), 8);
});
test("sai um prato e 0, 1 ou 2 doces diferentes, sem o que a pessoa evita", () => {
  for (const doces of [0, 1, 2]) for (let s = 1; s < 40; s++) { const op = { semente: s, evitar: ["porco", "camarao"], panelas: ["forno"] }, ids = montaVisita(V({ doces, semCarne: s % 2 === 0 }), op);
    assert.equal(new Set(ids).size, doces + 1); ids.forEach((id, i) => { const r = receitaDe(id); assert.ok(serveA(r, op)); assert.equal(r.ref.includes("s"), i > 0, r.nome); if (s % 2 === 0) assert.ok(semCarne(r), r.nome); }); }
});
test("o que a pessoa escolheu fica, e sai se deixar de servir", () => {
  const op = { semente: 1, evitar: [], panelas: ["forno", "pressao"] }, l = opcoesDaVisita(V({}), "prato", op), carne = l.find((r) => !semCarne(r)).id;
  assert.equal(montaVisita(V({ ids: [carne] }), op)[0], carne); assert.notEqual(montaVisita(V({ ids: [carne], semCarne: true }), op)[0], carne);
});
test("a divisão usa cada item uma vez, equilibra o gasto e respeita a troca", () => {
  const v = V({ a: 10, doces: 2 }), ids = montaVisita(v, { semente: 5 }), d = compraDetalhada(ids, { pessoas: 10 }), nomes = ["Ana", "Beto", "Carla"], leva = divideCompra(d.compra, nomes);
  assert.equal(Object.keys(leva).length, d.compra.length); const t = nomes.map((n) => d.compra.filter((x) => leva[x.ing] === n).reduce((s, x) => s + x.centavos, 0)); assert.ok(Math.max(...t) - Math.min(...t) <= Math.max(...d.compra.map((x) => x.centavos)));
  const k = d.compra[0].ing, outro = nomes.find((n) => n !== leva[k]); assert.equal(divideCompra(d.compra, nomes, { ...leva, [k]: outro })[k], outro); assert.deepEqual(divideCompra(d.compra, []), {});
  const txt = textoDaVisita(ids, 10, d.compra, leva, nomes); for (const x of d.compra) assert.ok(txt.includes(quantoDe(x))); assert.ok(!/undefined|NaN/.test(txt));
});
import { procura, livro } from "../js/livro.js"; import { passosDe } from "../js/preparo.js"; import { INGREDIENTES } from "../js/receitas.js";
test("\"sem\" tira o ingrediente de verdade: é questão de alergia", () => {
  const tem = (r, t) => Object.keys(r.ing).some((k) => INGREDIENTES[k].tem.includes(t));
  for (const [q, t] of [["pão sem ovo", "ovo"], ["bolo sem leite", "leite"], ["bolo sem lactose", "leite"], ["lanche sem glúten", "gluten"], ["almoço sem frango", "frango"], ["sopa sem carne", "boi"]]) { const l = procura(q); assert.ok(l.length, q); for (const r of l) assert.ok(!tem(r, t), `${q}: ${r.nome}`); }
});
test("o jeito de falar acha comida, e abóbora não sai crua", () => {
  for (const q of ["barato", "janta rápida", "comida mexicana", "comida baiana", "almoço vegano"]) assert.ok(procura(q).length > 0, q);
  for (const r of procura("janta rápida")) assert.ok(r.min <= 20 && r.ref.includes("j"));
  assert.equal(new Set(livro().filter((r) => r.livro === "bowl").map((r) => r.nome)).size, livro().filter((r) => r.livro === "bowl").length);
  const om = livro().filter((r) => /^Omelete/.test(r.nome) && r.ing.abobora).slice(0, 5); assert.ok(om.length); for (const r of om) assert.match(passosDe(r, 1).map((p) => p.texto).join(" "), /10 a 12 minutos/);
});
