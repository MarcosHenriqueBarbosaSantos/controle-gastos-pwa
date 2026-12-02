import test from "node:test";
import assert from "node:assert/strict";
import { faixasDaCorrida, regraDeAceite, corridaVale } from "../js/motorista.js";

const auto = regraDeAceite({ custoKm: 0.76 });

test("sem escolha do motorista, vale a sugestão do app", () => {
  const f = faixasDaCorrida(auto, {});
  assert.equal(f.minimo, 1.76); assert.equal(f.boa, 2); assert.equal(f.pessoal, false); assert.equal(f.aviso, null);
});
test("o motorista escolhe ruim abaixo de 1,80 e boa a partir de 2,50, e a corrida segue as faixas dele", () => {
  const f = faixasDaCorrida(auto, { ruim: 1.8, boa: 2.5 });
  assert.equal(f.minimo, 1.8); assert.equal(f.boa, 2.5); assert.equal(f.pessoal, true);
  assert.equal(corridaVale({ valor: 20, km: 8 }, f).veredito, "boa");      // 2,50 por km
  assert.equal(corridaVale({ valor: 16, km: 8 }, f).veredito, "vale");     // 2,00 por km
  assert.equal(corridaVale({ valor: 12, km: 8 }, f).veredito, "nao");      // 1,50 por km
});
test("mínimo abaixo do custo do carro: aviso de prejuízo; pouco acima: aviso de apertado", () => {
  assert.equal(faixasDaCorrida(auto, { ruim: 0.7 }).aviso.nivel, "prejuizo");
  assert.equal(faixasDaCorrida(auto, { ruim: 0.9 }).aviso.nivel, "apertado");
  assert.equal(faixasDaCorrida(auto, { ruim: 1.5 }).aviso, null);
});
test("boa menor que o mínimo é corrigida para ficar acima", () => {
  assert.equal(faixasDaCorrida(auto, { ruim: 2, boa: 1.5 }).boa, 2.2);
});
test("mínimo por hora entra na conta da corrida", () => {
  const f = faixasDaCorrida(auto, { hora: 40 });
  assert.equal(f.minimoHora, 40);
  assert.equal(corridaVale({ valor: 20, km: 8, min: 40 }, f, f.minimoHora).veredito, "nao");   // R$ 30 por hora
});
