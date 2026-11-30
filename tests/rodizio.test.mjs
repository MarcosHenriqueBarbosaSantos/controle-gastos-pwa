import test from "node:test";
import assert from "node:assert/strict";
import { rodizioNoDia, rodizioAgora, avisoDeRodizio } from "../js/motorista.js";

// 30/11/2026 é segunda-feira.
test("rodízio por final de placa: segunda 1 e 2 ... sexta 9 e 0; fim de semana livre", () => {
  assert.equal(rodizioNoDia("1", "2026-11-30"), true);
  assert.equal(rodizioNoDia(2, "2026-11-30"), true);
  assert.equal(rodizioNoDia("3", "2026-11-30"), false);
  assert.equal(rodizioNoDia("3", "2026-12-01"), true);   // terça
  assert.equal(rodizioNoDia("0", "2026-12-04"), true);   // sexta
  assert.equal(rodizioNoDia("9", "2026-12-04"), true);
  assert.equal(rodizioNoDia("1", "2026-12-05"), false);  // sábado
  assert.equal(rodizioNoDia("", "2026-11-30"), false);
  assert.equal(rodizioNoDia("12", "2026-11-30"), false);
});
test("rodízio agora: só nos dois horários", () => {
  assert.equal(rodizioAgora("1", new Date(2026, 10, 30, 8, 0)), true);
  assert.equal(rodizioAgora("1", new Date(2026, 10, 30, 12, 0)), false);
  assert.equal(rodizioAgora("1", new Date(2026, 10, 30, 17, 30)), true);
  assert.equal(rodizioAgora("1", new Date(2026, 10, 30, 20, 0)), false);
  assert.equal(rodizioAgora("5", new Date(2026, 10, 30, 8, 0)), false);
});
test("aviso do dia: hoje, amanhã ou nada", () => {
  assert.equal(avisoDeRodizio("1", "2026-11-30").quando, "hoje");
  assert.match(avisoDeRodizio("3", "2026-11-30").texto, /Amanhã é rodízio/);
  assert.equal(avisoDeRodizio("3", "2026-11-30").quando, "amanha");
  assert.equal(avisoDeRodizio("5", "2026-11-30"), null);
  assert.equal(avisoDeRodizio("", "2026-11-30"), null);
  assert.equal(avisoDeRodizio("9", "2026-12-04").quando, "hoje");
  assert.equal(avisoDeRodizio("1", "2026-12-04"), null);   // sexta: amanhã é sábado
});

import { AVISOS_RAPIDOS } from "../js/salas.js";
test("comunidade: avisos rápidos cabem numa mensagem de sala (até 280 letras) e não repetem", () => {
  assert.deepEqual(AVISOS_RAPIDOS.slice(0, 3), ["Rodízio aqui", "Corrida boa aqui", "Evitar aqui"]);
  assert.ok(AVISOS_RAPIDOS.every((t) => t.length >= 1 && t.length <= 280));
  assert.equal(new Set(AVISOS_RAPIDOS).size, AVISOS_RAPIDOS.length);
});
