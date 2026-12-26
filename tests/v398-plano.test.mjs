import test from "node:test";
import assert from "node:assert/strict";
import * as SA from "../js/saude.js";
import * as PL from "../js/plano.js";
import * as R from "../js/receitas.js";
import { ultimoDia } from "../js/comida.js";
const H = "2026-12-27", dia = (n) => new Date(Date.parse(H + "T12:00:00Z") - n * 864e5).toISOString().slice(0, 10);
const eu = (o = {}) => SA.limpaPerfil({ sexo: "m", idade: 30, peso: 88, altura: 178, objetivo: "perder", dias: 4, local: "academia", ...o });
const pesos = (...l) => l.map(([n, peso]) => ({ data: dia(n), peso }));

test("peso desejado: decide perder ou ganhar, com limites da altura", () => {
  const p = PL.comAlvo(eu(), 80); assert.deepEqual([p.objetivo, p.alvo, p.alvoDe], ["perder", 80, 88]);
  assert.equal(PL.comAlvo(eu(), 92).objetivo, "ganhar");
  const [a, b] = PL.limitesDoAlvo(eu()); assert.ok(a / 1.78 ** 2 >= 19 && b <= 88 * 1.2);
  assert.equal(PL.comAlvo(eu(), 45).alvo, 0);
});
test("quem precisa de profissional não recebe peso desejado, caminho nem ajuste", () => {
  for (const o of [{ idade: 16 }, { cuidados: ["transtorno"] }, { cuidados: ["gestante"] }, { cuidados: ["doenca"] }, { peso: 55 }]) {
    const p = eu({ ...o, alvo: 80, alvoDe: 90 }); assert.equal(PL.limitesDoAlvo(p), null); assert.equal(PL.caminho(p, H), null); assert.equal(PL.revisao(p, pesos([28, 88], [14, 88], [0, 88]), H), null); assert.equal(PL.comAlvo(p, 70).alvo, 0);
  }
});
test("caminho: o ritmo bate com as calorias e nunca passa de 1% do peso por semana", () => {
  const p = PL.comAlvo(eu(), 80), c = PL.caminho(p, H), m = SA.metaDoDia(p);
  assert.equal(c.falta, 8); assert.ok(Math.abs(c.ritmo - ((m.gasto - m.kcal) * 7) / 7700) < 0.02); assert.ok(c.ritmo <= 0.88); assert.ok(c.data > H);
  const chegou = PL.caminho({ ...p, peso: 80 }, H); assert.equal(chegou.chegou, true); assert.equal(chegou.pct, 100); assert.equal(PL.revisao({ ...p, peso: 80 }, [], H).tipo, "chegou");
});
test("revisão: parou, foi rápido demais ou está bom; com pouco dado, não opina", () => {
  const p = PL.comAlvo(eu(), 80);
  assert.equal(PL.revisao(p, pesos([7, 88], [0, 88]), H), null);
  assert.deepEqual([PL.revisao(p, pesos([21, 88], [14, 88.1], [7, 88], [0, 88]), H)].map((x) => [x.tipo, x.mais]), [["parado", -100]]);
  assert.equal(PL.revisao(p, pesos([21, 88], [14, 86.8], [7, 85.4], [0, 84]), H).mais, 150);
  assert.equal(PL.revisao(p, pesos([21, 88], [14, 87.6], [7, 87.1], [0, 86.7]), H).tipo, "bom");
  const g = PL.comAlvo(eu(), 92); assert.equal(PL.revisao(g, pesos([21, 88], [14, 88], [7, 88], [0, 88]), H).mais, 150);
});
test("ajuste nunca leva a meta abaixo do piso seguro", () => {
  const p = eu({ sexo: "f", peso: 60, altura: 160, dias: 2, ajuste: -300 }), m = SA.metaDoDia(p); assert.ok(m.kcal >= Math.floor(m.repouso / 50) * 50 && m.kcal >= 1200);
  assert.equal(SA.metaDoDia(eu({ cuidados: ["doenca"], ajuste: -300 })).kcal, SA.metaDoDia(eu({ cuidados: ["doenca"] })).kcal);
  assert.equal(PL.horaDePesar(pesos([7, 88]), H), true); assert.equal(PL.horaDePesar(pesos([6, 88]), H), false);
});
test("whey: receita só para quem usa, e vegano nunca vê", () => {
  const com = R.RECEITAS.filter(R.temWhey); assert.ok(com.length >= 8); assert.ok(com.every((r) => R.temProteina(r) || r.ref.includes("s")), com.filter((r) => !R.temProteina(r)).map((r) => r.nome).join());
  assert.equal(R.receitasQueServem({ evitar: ["whey"] }).filter(R.temWhey).length, 0); assert.equal(R.receitasQueServem({ evitar: ["leite"] }).filter(R.temWhey).length, 0);
  assert.equal(SA.usaSupl(eu({ suplemento: "sim" }), "whey"), true); assert.equal(SA.usaSupl(eu({ suplemento: "sim", usa: ["creatina"] }), "whey"), false); assert.equal(SA.usaSupl(eu({ suplemento: "sim", usa: ["whey"], cuidados: ["doenca"] }), "whey"), false);
});
test("repetir: só o que foi anotado à mão, do último dia com comida", () => {
  const c = [{ id: "1", data: dia(2), nome: "Pão" }, { id: "2", data: dia(1), nome: "Ovos" }, { id: "3", data: dia(1), nome: "Baião", prato: "x" }, { id: "4", data: H, nome: "Café" }];
  assert.deepEqual(ultimoDia(c, H).map((x) => x.nome), ["Ovos"]); assert.deepEqual(ultimoDia([{ id: "1", data: dia(20), nome: "Pão" }], H), []);
});
