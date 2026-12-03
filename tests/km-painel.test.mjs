import test from "node:test";
import assert from "node:assert/strict";
import { kmDoPainelNoTexto, diasSemKmDoPainel } from "../js/motorista.js";

test("foto do painel: pega o hodômetro perto do último km, não o parcial nem a hora", () => {
  assert.equal(kmDoPainelNoTexto(["TRIP A 312.4", "ODO 89.732 km", "14:25", "22°C"], 89500), 89732);
  assert.equal(kmDoPainelNoTexto(["89732", "1234"], 89500), 89732);
});
test("sem km anotado antes: o maior número plausível; nada parecido: null", () => {
  assert.equal(kmDoPainelNoTexto(["ODO 45 210", "TRIP 120"], 0), 45210);
  assert.equal(kmDoPainelNoTexto(["14:25", "22°C"], 0), null);
  assert.equal(kmDoPainelNoTexto(["12.000"], 89500), null);   // muito abaixo do último: não é o hodômetro
});
test("dias sem anotar o km", () => {
  assert.equal(diasSemKmDoPainel({ odo: 1, em: Date.now() - 4 * 864e5 }), 4);
  assert.equal(diasSemKmDoPainel(null), null);
});
