import test from "node:test";
import assert from "node:assert/strict";
import { faixasDasMedidas, avaliaOferta } from "../js/motorista.js";

const f = faixasDasMedidas({ minimo: 1.76, boa: 2 }, { km: { ruim: 1.8, otima: 2.2 }, hora: { ruim: 40, otima: 50 }, min: { ruim: 0.9, otima: 1 } });

test("o exemplo do Marcos: R$ 1,50 por km, mas R$ 60 por hora = mediana", () => {
  const r = avaliaOferta({ valor: 30, km: 20, min: 30 }, f);   // 1,50/km, 60/h, 1,00/min
  assert.equal(r.cores.km, "ruim"); assert.equal(r.cores.hora, "otima"); assert.equal(r.geral, "mediana");
});
test("50 minutos por R$ 50 = R$ 1,00 por minuto, dentro do programado; 60 min por R$ 40 abaixo", () => {
  assert.equal(avaliaOferta({ valor: 50, km: 20, min: 50 }, f).cores.min, "otima");
  const r = avaliaOferta({ valor: 40, km: 30, min: 60 }, f);
  assert.equal(r.geral, "ruim");
});
test("tudo acima do ótimo = ótima; sem minutos só o km conta", () => {
  assert.equal(avaliaOferta({ valor: 80, km: 25, min: 60 }, f).geral, "otima");
  assert.equal(avaliaOferta({ valor: 50, km: 20 }, f).geral, "otima");
});
test("formato antigo das faixas (ruim, boa, hora) continua valendo; sem nada, as sugestões", () => {
  const a = faixasDasMedidas({ minimo: 1.76, boa: 2 }, { ruim: 1.9, boa: 2.5, hora: 45 });
  assert.deepEqual(a.km, { ruim: 1.9, otima: 2.5 }); assert.equal(a.hora.ruim, 45);
  const b = faixasDasMedidas({ minimo: 1.76, boa: 2 }, {});
  assert.deepEqual(b.km, { ruim: 1.76, otima: 2 }); assert.deepEqual(b.hora, { ruim: 35, otima: 50 });
});
