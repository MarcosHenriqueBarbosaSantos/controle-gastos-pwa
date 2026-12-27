// Estoque de casa: quantidade, acabou, itens que não são de receita e a conferência com a receita.
import test from "node:test";
import assert from "node:assert/strict";
import { limpaEstoque, depoisDaBaixa, guardaOutros, daParaReceita, naoChega, medidasPara, entendeEstoque, criaEstoque } from "../js/estoque.js";
import * as R from "../js/receitas.js";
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
test("o jeito de escrever na lista não perde o item: Arroz, Arroz 5 kg, Batata", () => {
  const I = R.ingredienteDoNome; assert.deepEqual(["Arroz", "Arroz 5 kg", "Ovos", "Leite", "Batata", "Pão", "Feijão", "Carne", "Leite de coco", "Detergente", "Queijo muçarela 200 g"].map(I), ["arroz", "arroz", "ovo", "leite", "batata", "pao", "feijao", "", "leitecoco", "", "mucarela"]);
  const d = R.guardaCompra({}, [{ nome: "Arroz 5 kg", un: "", qtd: 1 }, { nome: "Batata", un: "", qtd: 1 }, { nome: "Ovos", un: "", qtd: 2 }, { nome: "Tomate", un: "kg", qtd: 0.5 }, { nome: "Leite", un: "", qtd: 3 }], "2026-12-27");
  assert.deepEqual(Object.fromEntries(Object.entries(d).map(([k, x]) => [k, x.q])), { arroz: 5000, batata: 1000, ovo: 24, tomate: 500, leite: 3000 });
  for (const [k, g] of Object.entries(INGREDIENTES)) assert.equal(I(g.nome), k, g.nome);
});
test("o estoque entende o que acabou, a quantidade e o que não é ingrediente", () => {
  const e = entendeEstoque("acabou o arroz, sem leite"); assert.deepEqual([e.acabou, e.ings, e.outros], [["arroz", "leite"], [], []]);
  assert.deepEqual(entendeEstoque("1,5 kg de arroz").qtds, { arroz: 1500 }); assert.deepEqual(entendeEstoque("arroz 2 kg, feijão 1 kg").qtds, { arroz: 2000, feijao: 1000 }); assert.deepEqual(entendeEstoque("6 ovos e 2 litros de leite").qtds, { ovo: 6, leite: 2000 });
  assert.deepEqual(entendeEstoque("doce de leite, sabonete de aveia").ings, []); assert.deepEqual(entendeEstoque("acabou o detergente").acabouOutros, ["detergente"]);
});
test("visita de 6: a compra é para 6, e a da semana não muda", () => {
  const um = R.compraDoPratoAMais([], ["strogonoff"], 1), seis = R.compraDoPratoAMais([], ["strogonoff"], 1, [], {}, 6), q = (l) => l.find((x) => x.ing === "peito").qtd;
  assert.ok(q(seis) >= receitaDe("strogonoff").ing.peito * 6 / 1000, String(q(seis))); assert.ok(q(um) < q(seis)); assert.equal(R.receitasQueServem({ evitar: ["i:abobrinha"] }).some((r) => r.ing.abobrinha), false);
});
