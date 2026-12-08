import test from "node:test";
import assert from "node:assert/strict";
import { combustivelUsado } from "../js/motorista.js";
test("sem dados: nada", () => assert.equal(combustivelUsado({}), null));
test("só álcool", () => assert.deepEqual(combustivelUsado({ precoLitro: 4, consumo: 8 }), { nome: "Álcool", litro: 4, kml: 8 }));
test("fica o mais barato por km", () => {
  assert.equal(combustivelUsado({ precoLitro: 4.5, consumo: 8, precoGas: 6, consumoGas: 12 }).nome, "Gasolina");   // 0,5625 x 0,5
  assert.equal(combustivelUsado({ precoLitro: 3.8, consumo: 8, precoGas: 6.3, consumoGas: 12 }).nome, "Álcool");   // 0,475 x 0,525
});
