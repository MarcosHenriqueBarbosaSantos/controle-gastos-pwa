// Km por litro: de um tanque cheio ao outro, com meio tanque no caminho, álcool e gasolina, e a comparação com o costume.
import test from "node:test";
import assert from "node:assert/strict";
import { tanquesFechados, costume, comparaTanque, estranho, kmDesdeOCheio, limpaTanques } from "../js/tanque.js";
const t = (id, em, o) => ({ id, em, tipo: "gas", litros: 20, valor: 120, cheio: true, km: null, ...o });

test("encheu, rodou e encheu: km dividido pelos litros que entraram", () => {
  const [a] = tanquesFechados([t("a", 1, { km: 240 })]);
  assert.equal(a.kml, 12); assert.equal(a.porKm, 0.5);
});
test("pôs só um pouco no caminho: os litros se somam ao tanque cheio seguinte", () => {
  const f = tanquesFechados([t("a", 1), t("b", 2, { litros: 10, valor: 60, cheio: false }), t("c", 3, { km: 300 })]);
  assert.equal(f.length, 1); assert.equal(f[0].litros, 30); assert.equal(f[0].kml, 10); assert.equal(f[0].valor, 180);
});
test("tanque cheio sem os km não vira número, e zera a conta para o próximo", () => {
  const f = tanquesFechados([t("a", 1, { litros: 40 }), t("b", 2, { km: 200 })]);
  assert.deepEqual(f.map((x) => x.kml), [10]);
});
test("misturou álcool e gasolina: mostra o número, mas não compara nem entra no costume", () => {
  const f = tanquesFechados([t("a", 1, { tipo: "alc", cheio: false }), t("b", 2, { km: 300 })]);
  assert.equal(f[0].misto, true); assert.equal(comparaTanque(f[0], 10), null); assert.equal(costume(f, "gas"), null);
});
test("gastou mais que o costume: diz quanto custou a diferença", () => {
  const f = tanquesFechados([t("a", 1, { km: 240 }), t("b", 2, { km: 240 }), t("c", 3, { km: 200 })]), base = costume(f, "gas", "c");
  assert.deepEqual(base, { kml: 12, n: 2 });
  const c = comparaTanque(f[2], base.kml);
  assert.equal(c.tom, "mais"); assert.equal(c.pct, -17); assert.equal(c.dinheiro, 20);   // 200 km a 12 km/l = 16,67 L; usou 20: 3,33 L x R$ 6
  assert.equal(comparaTanque(f[0], 12).tom, "igual"); assert.equal(comparaTanque(tanquesFechados([t("d", 1, { km: 280 })])[0], 12).tom, "menos");
});
test("número trocado vira pergunta; moto tem o limite dela", () => {
  assert.match(estranho(120), /Confira/); assert.equal(estranho(11), null); assert.equal(estranho(40, "moto"), null); assert.match(estranho(40), /40 km por litro/);
});
test("km das jornadas: só as começadas depois do último tanque cheio", () => {
  const l = [t("a", 1000)], js = [{ ini: 500, fim: 900, km: 80 }, { ini: 1500, fim: 2000, km: 120 }, { ini: 2100, km: 10 }];
  assert.equal(kmDesdeOCheio(l, js), 120); assert.equal(kmDesdeOCheio([], js), 0);
});
test("dado quebrado na memória não derruba a conta", () => {
  assert.deepEqual(limpaTanques(null), []); assert.deepEqual(limpaTanques([null, {}, { em: 1, litros: "x" }]), []);
});
