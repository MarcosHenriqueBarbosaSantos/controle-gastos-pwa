import test from "node:test";
import assert from "node:assert/strict";
import { ganhosDaBolha } from "../js/motorista.js";

test("o total de hoje de cada app vira o ganho da jornada, tirando o que já foi lançado hoje", () => {
  const r = ganhosDaBolha("Uber:223.48;99:27.04", { uber: 100 });
  assert.deepEqual(r.apps, { uber: 123.48, 99: 27.04 }); assert.equal(r.total, 150.52);
});
test("nada novo, valor estranho ou texto vazio: nada a salvar", () => {
  assert.equal(ganhosDaBolha("Uber:80", { uber: 100 }), null);
  assert.equal(ganhosDaBolha("Uber:abc;99:-3"), null);
  assert.equal(ganhosDaBolha(""), null);
});
