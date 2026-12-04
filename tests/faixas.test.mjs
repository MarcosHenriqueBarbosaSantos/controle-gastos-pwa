import test from "node:test";
import assert from "node:assert/strict";
import { faixasDaCorrida, faixasDasMedidas, faixasEmTexto, regraDeAceite, corridaVale } from "../js/motorista.js";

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
test("boa menor que o mínimo é corrigida para ficar acima (15% acima, a mesma regra do Leitor de corridas)", () => {
  assert.equal(faixasDaCorrida(auto, { ruim: 2, boa: 1.5 }).boa, 2.3);
});
test("o mínimo e a boa da regra são sempre os mesmos números do Leitor de corridas (faixasDasMedidas)", () => {
  const casos = [{}, null, undefined, { ruim: 1.8, boa: 2.5 }, { ruim: 2, boa: 1.5 }, { km: { ruim: 1.9, otima: 2.4 }, hora: { ruim: 40, otima: 55 } }, { km: { ruim: 0, otima: 2.6 } }, { hora: 40 }];
  for (const autoX of [auto, regraDeAceite({ custoKm: 0 }), regraDeAceite({ custoKm: 1.2, minimoHora: 30, kmPorHora: 20 })])
    for (const p of casos) {
      const r = faixasDaCorrida(autoX, p), fx = faixasDasMedidas(r.sugestao, p || {});
      assert.equal(r.minimo, fx.km.ruim, JSON.stringify(p)); assert.equal(r.boa, fx.km.otima, JSON.stringify(p));
    }
});
test("as faixas em palavras simples, para as telas que só mostram o valor", () => {
  const t = faixasEmTexto(faixasDasMedidas({ minimo: 1.76, boa: 2 }, {}));
  assert.equal(t.km.boa, "a partir de R$ 2,00 por km"); assert.equal(t.km.ruim, "até R$ 1,76 por km");
  assert.equal(t.hora.boa, "a partir de R$ 50,00 por hora"); assert.equal(t.min.ruim, "até R$ 0,70 por minuto");
  assert.equal(t.curto, "Boa a partir de R$ 2,00 por km, ruim até R$ 1,76");
});
test("mínimo por hora entra na conta da corrida", () => {
  const f = faixasDaCorrida(auto, { hora: 40 });
  assert.equal(f.minimoHora, 40);
  assert.equal(corridaVale({ valor: 20, km: 8, min: 40 }, f, f.minimoHora).veredito, "nao");   // R$ 30 por hora
});
