import test from "node:test";
import assert from "node:assert/strict";
import { entendeCozinha, receitasParaAgora, refQueServe, ehOPrato, ehPedidoDeCozinha } from "../js/cozinha.js";
const O = { hora: 8, panelas: ["forno", "pressao"] }, acha = (f) => { const r = entendeCozinha(f); return receitasParaAgora({ ...r, ref: r.ref || refQueServe(r, O) }, O); };
test("sem pão em casa: quem pede para fazer um pão recebe receita de pão, só com o que tem", () => {
  const f = "Hoje de manhã eu tô sem pão, queria fazer um pão, algo do tipo. Eu tenho farinha, tenho fermento, tenho tudo, ovo", r = entendeCozinha(f);
  assert.deepEqual([r.prato, r.ref, r.sem], ["pao", "c", ["pao", "forma"]]); assert.ok(!r.tenho.includes("pao")); assert.ok(ehPedidoDeCozinha(f));
  const l = acha(f); assert.equal(l[0].r.id, "fazer-pao-frigideira"); assert.equal(l[0].pesa, 0); assert.ok(l.every((x) => !x.r.ing.pao && !x.r.ing.forma));
});
test("querer pão com ovo não é fazer pão; fermento biológico leva ao pão de forno", () => {
  assert.equal(entendeCozinha("quero pão com ovo").prato, ""); assert.equal(acha("tenho fermento biológico e farinha, quero fazer pão")[0].r.id, "fazer-pao-forno");
  assert.equal(acha("sem forno: quero fazer um pão, tenho farinha")[0].r.usa, "");
});
test("o prato pedido pelo nome vem primeiro, com o que a pessoa tem na frente", () => {
  assert.equal(acha("quero fazer um bolo, tenho farinha, ovo, açúcar e leite")[0].r.id, "bolo-simples"); assert.ok(acha("quero panqueca, tenho farinha, ovo e leite").every((x) => ehOPrato(x.r, "panqueca"))); assert.ok(acha("quero macarrão, tenho atum")[0].r.ing.atum);
  const p = entendeCozinha("quero fazer pizza, tenho farinha e queijo"); assert.equal(p.prato, "pizza"); assert.equal(acha("quero fazer pizza, tenho farinha e queijo")[0].r.id, "pizza-caseira"); assert.ok(acha("quero fazer pizza sem glúten, tenho queijo e ovo").every((x) => !ehOPrato(x.r, "pizza")));
});
