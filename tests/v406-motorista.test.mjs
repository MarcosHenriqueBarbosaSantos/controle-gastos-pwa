// O combustível que a pessoa põe manda na conta, encerrar guarda os gastos da jornada e abastecer conta como atividade.
import test from "node:test";
import assert from "node:assert/strict";
import { combustivelUsado, turnoDaJornada, ultimaAtividade } from "../js/motorista.js";
import { combustivelPorKm, custoDoVeiculo } from "../js/extras.js";
const V = { kmMes: 1000, consumo: 8, precoLitro: 4, consumoGas: 12, precoGas: 6.6 };
test("sem escolha vale o mais barato; com escolha vale o que a pessoa põe", () => {
  assert.equal(combustivelPorKm(V).melhor, "alcool"); assert.equal(combustivelPorKm({ ...V, usa: "gas" }).melhor, "gasolina"); assert.equal(combustivelUsado({ ...V, usa: "gas" }).nome, "Gasolina"); assert.equal(combustivelUsado(V).nome, "Álcool");
  assert.equal(custoDoVeiculo({ ...V, usa: "gas" }).total, 550); assert.equal(combustivelPorKm({ consumo: 8, precoLitro: 4, usa: "gas" }).melhor, "alcool");
});
test("a jornada encerrada sabe quais gastos são dela; abastecer mostra que ainda estava rodando", () => {
  const a = { ini: 1000, parcialEm: 2000, gastoEm: 5000 }; assert.equal(ultimaAtividade(a, 9000), 5000);
  assert.deepEqual(turnoDaJornada(a, { id: "x", fim: 9000, comb: 50, gids: ["g"] }).gids, ["g"]); assert.equal("gids" in turnoDaJornada(a, { id: "x", fim: 9000 }), false);
});
