import test from "node:test";
import assert from "node:assert/strict";
import { metaEmTresMedidas } from "../js/motorista.js";

test("meta por dia vira por hora e por km", () => {
  assert.deepEqual(metaEmTresMedidas({ valor: 240, horasDia: 8, kmDia: 120 }), { dia: 240, hora: 30, km: 2 });
});
test("digitar a hora ou o km refaz o dia", () => {
  assert.equal(metaEmTresMedidas({ valor: 30, de: "hora", horasDia: 8, kmDia: 120 }).dia, 240);
  assert.equal(metaEmTresMedidas({ valor: 2, de: "km", horasDia: 8, kmDia: 120 }).dia, 240);
});
test("sem km do carro, a medida por km fica vazia e o dia segue", () => {
  const r = metaEmTresMedidas({ valor: 200, horasDia: 8, kmDia: 0 });
  assert.equal(r.km, null); assert.equal(r.hora, 25);
  assert.equal(metaEmTresMedidas({ valor: 2, de: "km", horasDia: 8, kmDia: 0 }).dia, 0);
});
test("valor vazio ou negativo dá tudo zerado", () => {
  assert.deepEqual(metaEmTresMedidas({ valor: -5, horasDia: 8, kmDia: 100 }), { dia: 0, hora: null, km: null });
});
