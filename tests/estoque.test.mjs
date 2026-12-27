// Estoque de casa: quantidade, acabou, itens que não são de receita e a conferência com a receita.
import test from "node:test";
import assert from "node:assert/strict";
import { limpaEstoque, depoisDaBaixa, guardaOutros, daParaReceita, naoChega, medidasPara, entendeEstoque, criaEstoque } from "../js/estoque.js";
import { INGREDIENTES, receitaDe, receitasComOQueTenho, itensDaCompra, chaveDoIngrediente, usaDaDespensa } from "../js/receitas.js";

test("2 colheres de arroz não fazem uma receita que pede mais", () => {
  assert.equal(daParaReceita("arroz", 370, { despensa: { arroz: 24 } }).s, "pouco");
  assert.equal(daParaReceita("arroz", 370, { despensa: { arroz: 400 } }).s, "tem");
  assert.equal(daParaReceita("arroz", 370, { acabou: ["arroz"] }).s, "acabou");
  assert.equal(daParaReceita("arroz", 370, { casa: ["arroz"] }).s, "tem");
  assert.equal(daParaReceita("arroz", 370, {}).s, "");
  const todos = Object.keys(INGREDIENTES), livre = receitasComOQueTenho(todos), com = receitasComOQueTenho(todos, { pouco: (r) => naoChega(r, 2, { arroz: 24 }) });
  assert.ok(com.prontas.length < livre.prontas.length); assert.ok(com.prontas.every((x) => !x.r.ing.arroz));
});
test("fermento entra na compra como pote inteiro, e o que sobrou no estoque não é comprado de novo", () => {
  const r = Object.keys(INGREDIENTES).length && receitasComOQueTenho(Object.keys(INGREDIENTES)).prontas.map((x) => x.r).find((x) => x.ing.fermento);
  const f = itensDaCompra([r.id], 1).find((x) => x.ing === "fermento"); assert.equal(f.qtd, 1); assert.equal(f.ref, INGREDIENTES.fermento.preco);
  assert.equal(itensDaCompra([r.id], 1, [], { fermento: INGREDIENTES.fermento.vem }).some((x) => x.ing === "fermento"), false);
});
test("cozinhou tudo: acabou; voltou: não está mais acabado", () => {
  const a = { arroz: { q: 50, em: "2026-12-01" } }, e = depoisDaBaixa({}, a, {}); assert.deepEqual(e.acabou, ["arroz"]); assert.deepEqual(depoisDaBaixa(e, {}, a).acabou, []);
});
test("o que não é de receita fica pelo nome; lixo não quebra", () => {
  const e = guardaOutros(null, [{ nome: "Detergente" }, { nome: "Arroz 1 kg" }], (n) => Boolean(chaveDoIngrediente(n))); assert.deepEqual(Object.values(e.outros), [{ nome: "Detergente", nivel: 2 }]);
  assert.deepEqual(limpaEstoque({ acabou: ["nada", "constructor", "arroz"], outros: { x: null, y: { nome: "Y", nivel: 9 } } }), { acabou: ["arroz"], outros: { y: { nome: "Y", nivel: 2 } } });
});
test("medidas e texto", () => {
  assert.ok(medidasPara("arroz").some(([, n]) => n === "xícaras")); assert.equal(medidasPara("ovo").length, 1);
  const t = entendeEstoque("arroz, ovo e detergente"); assert.deepEqual([t.ings, t.outros.map((x) => x.toLowerCase())], [["arroz", "ovo"], ["detergente"]]);
});
test("dizer a quantidade tira o 'tenho' sem quantidade, para a conta valer", () => {
  let casa = ["arroz", "ovo"]; const p = {}, e = criaEstoque({ $: () => null, prefs: () => p, salvaPrefs() {}, hoje: () => "2026-12-27", casa: () => casa, grava: (m) => { casa = m.casa; } });
  e.poe({ arroz: { q: 30, em: "2026-12-27" } }); assert.deepEqual(casa, ["ovo"]); e.poe({}); assert.deepEqual(p.estoque.acabou, ["arroz"]);
  assert.equal(e.temEmCasa("Arroz 1 kg"), "");
});
