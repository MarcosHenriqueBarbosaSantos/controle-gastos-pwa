// A tela Contas: três abas (Do mês, Previstas, Do dia a dia), cada uma com total, pago e falta que batem com o resto do app.
import { test } from "node:test";
import assert from "node:assert/strict";
import { calcMes, contasPorAba, faltaPagarNoMes, diaADiaDoMes, CARTAO } from "../js/calc.js";

const base = () => ({
  lancamentos: [
    { id: "l1", data: "2026-11-03", descricao: "Mercado", tipo: "Despesa", categoria: "Mercado", forma: "Pix", valor: 120 },
    { id: "l2", data: "2026-11-05", descricao: "Compra no cartão", tipo: "Despesa", categoria: "Lazer", forma: CARTAO, valor: 60 },
  ],
  fixos: [
    { id: "f1", tipo: "Despesa", descricao: "Aluguel", categoria: "Moradia", dia: 10, valor: 1200, desde: "2026-01-01", ate: null },
    { id: "f2", tipo: "Despesa", descricao: "Internet", categoria: "Moradia", dia: 15, valor: 99.9, desde: "2026-01-01", ate: null },
    { id: "f3", tipo: "Despesa", descricao: "Streaming", categoria: "Lazer", dia: 20, valor: 39.9, forma: CARTAO, cartao_id: "", desde: "2026-01-01", ate: null },
    { id: "f4", tipo: "Despesa", descricao: "Academia", categoria: "Saúde", dia: 25, valor: 90, desde: "2026-01-01", ate: null },
    { id: "d1", tipo: "Despesa", descricao: "Café", categoria: "Alimentação", dia: 1, valor: 10, repete: "diario", desde: "2026-11-01", ate: null },
    { id: "r1", tipo: "Receita", descricao: "Salário", categoria: "Salário", dia: 5, valor: 3000, desde: "2026-01-01", ate: null },
    { id: "r2", tipo: "Receita", descricao: "Aluguel recebido", categoria: "Outros", dia: 20, valor: 500, desde: "2026-01-01", ate: null },
  ],
  faturas: [{ id: "fa1", cartao: "Roxo", vencimento: "2026-11-18", valor: 454.6, status: "Aberta" }, { id: "fa2", cartao: "Azul", vencimento: "2026-11-08", valor: 80, status: "Paga" }],
  cartoes: [], pagos: [{ fixo_id: "f1", mes: "2026-11-01" }, { fixo_id: "d1", mes: "2026-11-02" }], foraDoMes: [],
});
const HOJE = "2026-11-14", c = () => calcMes(base(), "2026-11", HOJE);

test("Do mês: total = pago + falta + o que vai na fatura; as de todo dia ficam de fora", () => {
  const { mes } = contasPorAba(c(), HOJE);
  assert.equal(mes.itens.length, 4);
  assert.equal(mes.pago, 1200);
  assert.equal(mes.falta, 189.9);
  assert.equal(mes.naFatura, 39.9);
  assert.equal(mes.total, 1429.8);
  assert.equal(mes.total, Math.round((mes.pago + mes.falta + mes.naFatura) * 100) / 100);
});
test("Do mês: as entradas fixas têm total, recebido e o que ainda entra", () => {
  const { entradas } = contasPorAba(c(), HOJE).mes;
  assert.deepEqual([entradas.total, entradas.recebido, entradas.falta], [3500, 3000, 500]);
});
test("Previstas: o que falta pagar é o mesmo número do Início e do Extrato", () => {
  const cm = c(), { previstas } = contasPorAba(cm, HOJE);
  assert.equal(previstas.falta, faltaPagarNoMes(cm));
  assert.equal(previstas.total, Math.round((previstas.pago + previstas.falta) * 100) / 100);
  assert.deepEqual([...new Set(previstas.itens.map((o) => o.descricao))], ["Café", "Internet", "Academia"]);
  assert.equal(previstas.itens.filter((o) => o.descricao === "Café").length, 29);   // o mês todo, menos o dia já marcado como pago
  assert.deepEqual(previstas.faturas.map((f) => f.cartao), ["Roxo"]);
});
test("Previstas: o que já passou e foi pago não conta, o pago adiantado conta", () => {
  const st = base(); st.pagos.push({ fixo_id: "f2", mes: "2026-11-01" });
  const { previstas } = contasPorAba(calcMes(st, "2026-11", HOJE), HOJE);
  assert.equal(previstas.pago, 99.9);
  assert.equal(previstas.falta, 90 + 454.6 + 290);
});
test("Do dia a dia: os lançados batem com o dia a dia do Extrato; as de todo dia se somam", () => {
  const cm = c(), { dia } = contasPorAba(cm, HOJE);
  assert.equal(dia.lancadosTotal, diaADiaDoMes(cm).valor);
  assert.equal(dia.lancadosTotal, 120);
  assert.equal(dia.todoDiaTotal, 300);   // 30 dias de novembro, 10 por dia
  assert.equal(dia.total, 120 + 300);
  assert.equal(dia.pago, 120 + 10);
  assert.equal(dia.falta, 290);
});
