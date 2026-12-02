import test from "node:test";
import assert from "node:assert/strict";
import { saudeDoCarro, PECAS_DO_CARRO } from "../js/motorista.js";

test("sem km do painel ou sem nada anotado, nenhuma peça tem conta e a saúde geral fica vazia", () => {
  const s = saudeDoCarro(0, {});
  assert.equal(s.itens.length, PECAS_DO_CARRO.length); assert.equal(s.geral, null); assert.ok(s.itens.every((x) => x.nivel === "sem"));
});
test("óleo vem da troca já anotada; pastilhas do registro novo; a geral é a média do que sobra", () => {
  const s = saudeDoCarro(85000, { oleoKm: 80000, oleoCada: 10000, pecas: { pastilhas: { km: 60000, cada: 30000 } } });
  const oleo = s.itens.find((x) => x.id === "oleo"), past = s.itens.find((x) => x.id === "pastilhas");
  assert.equal(oleo.falta, 5000); assert.equal(oleo.resta, 0.5); assert.equal(oleo.nivel, "ok");
  assert.equal(past.falta, 5000); assert.equal(past.resta, 0.17);
  assert.equal(s.geral, 34); assert.equal(s.atencao, 0);
});
test("perto com 10% ou 1.000 km; passou quando o km já passou", () => {
  const s = saudeDoCarro(89500, { oleoKm: 80000, pecas: { pneus: { km: 30000 }, correia: { km: 20000, cada: 60000 } } });
  assert.equal(s.itens.find((x) => x.id === "oleo").nivel, "perto");
  assert.equal(s.itens.find((x) => x.id === "pneus").nivel, "passou");
  assert.equal(s.itens.find((x) => x.id === "correia").nivel, "passou");
  assert.equal(s.atencao, 3);
});
