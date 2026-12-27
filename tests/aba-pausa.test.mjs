import test from "node:test";
import assert from "node:assert/strict";
import { pausaPedida, marcasDaAba } from "../js/motorista.js";
const H = 3600000;
test("pausar duas vezes pela aba não retoma, e a hora é a do toque", () => {
  const a = { ini: H, pausado: 0, pausaIni: null };
  assert.equal(pausaPedida(a, "pausar", 2 * H, 2 * H + 5000), true); assert.equal(a.pausaIni, 2 * H);
  assert.equal(pausaPedida(a, "pausar", 2 * H + 9000, 2 * H + 9000), true); assert.equal(a.pausaIni, 2 * H);
  assert.equal(pausaPedida(a, "continuar", 3 * H, 3 * H), false); assert.equal(a.pausado, H); assert.equal(a.pausaIni, null);
  assert.equal(pausaPedida(a, "continuar", 4 * H, 4 * H), false); assert.equal(a.pausado, H);
});
test("sem o pedido alterna, e hora impossível vira agora", () => {
  const a = { ini: 10 * H, pausado: 0, pausaIni: null };
  pausaPedida(a, "", 0, 11 * H); assert.equal(a.pausaIni, 11 * H); pausaPedida(a, undefined, undefined, 12 * H); assert.equal(a.pausado, H);
  pausaPedida(a, "pausar", 99 * H, 13 * H); assert.equal(a.pausaIni, 13 * H);
});
test("cancelada ou desmarcada na aba deixa de ser aceita no app", () => {
  const l = [{ t: 1, ac: true }, { t: 2, ac: true }, { t: 3 }, { t: 4, ac: true }];
  assert.equal(marcasDaAba(l, [{ t: 1, ac: true, canc: true }, { t: 2, ac: false }, { t: 3, ac: true }, { t: 4 }]), true);
  assert.deepEqual(l, [{ t: 1 }, { t: 2 }, { t: 3, ac: true }, { t: 4, ac: true }]); assert.equal(marcasDaAba(l, []), false);
});
