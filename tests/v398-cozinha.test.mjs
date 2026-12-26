import test from "node:test";
import assert from "node:assert/strict";
import { entendeCozinha, ehPedidoDeCozinha, receitasParaAgora, refQueServe } from "../js/cozinha.js";
import * as SA from "../js/saude.js";
import * as R from "../js/receitas.js";
const O = { hora: 12, panelas: ["forno", "pressao"] };
test("a frase do dono: quantas pessoas, qual refeição e o que tem", () => {
  const r = entendeCozinha("Tô com 5 pessoas aqui, eu quero um café da manhã e eu tenho ovo, pão e queijo");
  assert.deepEqual([r.pessoas, r.ref, r.tenho], [5, "c", ["ovo", "pao", "forma", "mucarela"]]);
  const x = receitasParaAgora(r, O)[0]; assert.ok(x.r.ref.includes("c") && x.pesa <= 1 && x.r.ing.ovo);
});
test("gente: várias formas de dizer", () => {
  for (const [f, n, k] of [["somos quatro", 4, 0], ["eu e minha esposa, janta", 2, 0], ["almoço para três", 3, 0], ["só eu", 1, 0], ["2 adultos e 2 crianças", 2, 2], ["eu e mais 3 amigos", 4, 0], ["tenho 3 ovos e 2 tomates", 0, 0]]) { const r = entendeCozinha(f); assert.deepEqual([r.pessoas, r.criancas], [n, k], f); }
});
test("não tenho, sem e não quero: não viram o que tem", () => {
  const r = entendeCozinha("tenho arroz e feijão, não tenho ovo nem tomate"); assert.deepEqual([r.tenho, r.sem], [["arroz", "feijao"], ["ovo", "tomate"]]);
  assert.ok(receitasParaAgora({ ...r, ref: "a" }, O).every((x) => !x.r.ing.ovo && !x.r.ing.tomate));
  const s = entendeCozinha("jantar sem carne, tenho macarrão"); assert.ok(receitasParaAgora(s, O).length && receitasParaAgora(s, O).every((x) => !["acem", "moida", "calabresa", "peito", "frango", "sardinha", "atum"].some((k) => x.r.ing[k])));
  assert.deepEqual(entendeCozinha("não tenho carne, tenho frango").evitar, []);
});
test("nomes parecidos não se confundem, e o que o app não conhece é dito", () => {
  assert.deepEqual(entendeCozinha("tenho batata doce, leite condensado e café").tenho, ["batatadoce", "leitecond", "cafe"]); assert.equal(entendeCozinha("tenho batata doce").ref, "");
  assert.deepEqual(entendeCozinha("tenho palmito e arroz").estranhas, ["palmito"]);
});
test("sem dizer a refeição, vale a hora, ou a que fecha com o que tem", () => { assert.equal(refQueServe(entendeCozinha(""), O), "a"); assert.equal(refQueServe(entendeCozinha("tenho banana e aveia"), O), "c"); });
test("no Lançar: gasto continua gasto, comida vira receita", () => {
  for (const f of ["gastei 32 no mercado", "café 5", "mercado 50, farmácia 30 e uber 20", "almoço 25 no débito", "pão e leite 15", "paguei o jantar 80", "uma água 3 reais", "leite 6 e pão 8", "jantar com 3 amigos 90", "comprei ovo e pão", "iniciar jornada", "tenho que pagar a luz"]) assert.equal(ehPedidoDeCozinha(f), false, f);
  for (const f of ["quero um café da manhã, tenho ovo e pão", "somos 4, tenho arroz e frango", "o que fazer com ovo e batata", "almoço para 2 pessoas"]) assert.equal(ehPedidoDeCozinha(f), true, f);
});
const eu = (o) => SA.limpaPerfil({ sexo: "f", idade: 30, peso: 60, altura: 165, objetivo: "perder", dias: 3, ...o });
test("saúde: com mais de um cuidado, vale o que pede mais, em qualquer ordem", () => {
  for (const c of [["doenca", "transtorno"], ["doenca", "gestante"]]) { const m = SA.metaDoDia(eu({ cuidados: c })); assert.equal(m.kcal, 0); assert.equal(m.agua, 0); }
  const d = SA.metaDoDia(eu({ cuidados: ["doenca"] })); assert.deepEqual([d.agua, d.prot], [0, 0]); assert.ok(d.kcal > 0);
});
test("saúde: quem já é magro não recebe corte, e a meta própria tem piso de 75% do gasto", () => {
  for (const o of [{ peso: 51 }, { sexo: "m", idade: 75, peso: 56, altura: 170 }]) { const p = eu(o), m = SA.metaDoDia(p); assert.equal(m.objetivo, "manter"); assert.ok(m.kcal >= m.gasto - 50); assert.ok(SA.avisoDeSaude(p)); assert.ok(SA.metaDoDia({ ...p, kcalSua: 900 }).kcal >= m.gasto - 50); }
  const a = eu({ sexo: "m", peso: 90, altura: 180, nivel: "atleta", dias: 6, kcalSua: 1500 }), m = SA.metaDoDia(a); assert.ok(m.kcal >= m.gasto * 0.75 - 50);
  assert.equal(SA.metaDoDia(eu({ peso: 140 })).agua, 3.5);
});
test("vegano tem café e lanche com proteína", () => { const v = ["boi", "porco", "frango", "peixe", "ovo", "leite", "whey"]; for (const ref of ["c", "l"]) assert.ok(R.receitasQueServem({ ref, evitar: v }).filter(R.temProteina).length >= 2, ref); });
