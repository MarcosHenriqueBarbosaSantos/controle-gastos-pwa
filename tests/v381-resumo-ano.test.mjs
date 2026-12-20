// v381: Resumo do ano (IR): a parcela do carro aparece em linha separada, fora do total de gastos e do resultado.
import test from "node:test";
import assert from "node:assert/strict";
import { resumoAnualDoMotorista, grupoDoCarro, ehParcelaDoCarro, linhasDoResumoAnual, textoDoResumoAnual, csvDoResumoAnual } from "../js/anual.js";

const brl = (v) => "R$ " + v.toFixed(2).replace(".", ",");
const st = () => ({ lancamentos: [
  { id: "a", data: "2026-03-10", descricao: "Gasolina", tipo: "Despesa", categoria: "Transporte", forma: "Pix", valor: 200 },
  { id: "b", data: "2026-04-10", descricao: "Oficina", tipo: "Despesa", categoria: "Transporte", forma: "Pix", valor: 340.3 },
  { id: "c", data: "2026-05-05", descricao: "Parcela do carro", tipo: "Despesa", categoria: "Transporte", forma: "Pix", valor: 650 },
  { id: "d", data: "2026-06-05", descricao: "Parcela do carro", tipo: "Despesa", categoria: "Transporte", forma: "Pix", valor: 650 },
], fixos: [] });

test("parcela do carro é reconhecida e não é um grupo de gasto dedutível", () => {
  assert.equal(ehParcelaDoCarro({ tipo: "Despesa", descricao: "Parcela do carro", categoria: "Transporte" }), true);
  assert.equal(ehParcelaDoCarro({ tipo: "Despesa", descricao: "Financiamento do carro", categoria: "Transporte" }), true);
  assert.equal(grupoDoCarro({ tipo: "Despesa", descricao: "Parcela do carro", categoria: "Transporte" }), "parcela");
  assert.equal(grupoDoCarro({ tipo: "Despesa", descricao: "Aluguel do carro", categoria: "Transporte" }), "outros", "aluguel de locadora continua como gasto do carro");
});

test("o total de gastos e o resultado não incluem a parcela (R$ 1.300 à parte)", () => {
  const r = resumoAnualDoMotorista({ st: st(), turnos: [], ano: 2026, ate: "2026-12-31" });
  assert.equal(r.parcelaCarro, 1300);
  assert.equal(r.gastoCarro, 540.3, "só combustível e manutenção");
  assert.equal(r.resultado, -540.3, "sem ganhos: o resultado é só os gastos dedutíveis, sem os R$ 1.300");
  assert.ok(r.meses.every((m) => m.carro === 0 || [3, 4].includes(Number(m.m.slice(5)))), "a parcela não entra no mês a mês");
});

test("PDF, WhatsApp e planilha mostram a parcela em linha separada com o aviso do contador", () => {
  const r = resumoAnualDoMotorista({ st: st(), turnos: [], ano: 2026, ate: "2026-12-31" });
  const pdf = linhasDoResumoAnual(r, brl).map((l) => l.t).join("\n"), zap = textoDoResumoAnual(r, brl), csv = csvDoResumoAnual(r);
  assert.match(pdf, /Parcela do carro\s+R\$ 1300,00/); assert.match(pdf, /confirme com o contador/);
  assert.match(zap, /Parcela do carro: R\$ 1300,00 \(fora do total; confirme com o contador\)/);
  assert.match(csv, /Fora do total;Parcela do carro \(confirme com o contador\);;1300,00/);
});

test("sem parcela, nada muda e nenhuma linha extra aparece", () => {
  const s = st(); s.lancamentos = s.lancamentos.slice(0, 2);
  const r = resumoAnualDoMotorista({ st: s, turnos: [], ano: 2026, ate: "2026-12-31" });
  assert.equal(r.parcelaCarro, 0);
  assert.doesNotMatch(linhasDoResumoAnual(r, brl).map((l) => l.t).join("\n"), /Parcela do carro/);
});
