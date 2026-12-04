// "Falta pagar" do mês: um número só, com o mesmo cálculo no Início, no Extrato, em Contas do mês, no calendário e na Jornada.
import { test } from "node:test";
import assert from "node:assert/strict";
import { calcMes, faltaPagarNoMes, calendarioDoMes, planoDoMes, CARTAO } from "../js/calc.js";

const base = () => ({
  lancamentos: [{ id: "l1", data: "2026-11-03", descricao: "Mercado", tipo: "Despesa", categoria: "Mercado", forma: "Pix", valor: 120 }],
  fixos: [
    { id: "f1", tipo: "Despesa", descricao: "Aluguel", categoria: "Moradia", dia: 10, valor: 1200, desde: "2026-01-01", ate: null },
    { id: "f2", tipo: "Despesa", descricao: "Internet", categoria: "Moradia", dia: 15, valor: 99.9, desde: "2026-01-01", ate: null },
    { id: "f3", tipo: "Despesa", descricao: "Streaming", categoria: "Lazer", dia: 20, valor: 39.9, forma: CARTAO, cartao_id: "", desde: "2026-01-01", ate: null },
    { id: "f4", tipo: "Despesa", descricao: "Academia", categoria: "Saúde", dia: 25, valor: 90, desde: "2026-01-01", ate: null },
    { id: "r1", tipo: "Receita", descricao: "Salário", categoria: "Salário", dia: 5, valor: 3000, desde: "2026-01-01", ate: null },
  ],
  faturas: [
    { id: "fa1", cartao: "Roxo", vencimento: "2026-11-18", valor: 454.6, status: "Aberta" },
    { id: "fa2", cartao: "Azul", vencimento: "2026-11-08", valor: 80, status: "Paga" },
  ],
  cartoes: [], pagos: [{ fixo_id: "f1", mes: "2026-11-01" }], foraDoMes: [],
});

test("falta pagar = contas fixas fora do cartão ainda sem pagar + faturas do mês em aberto", () => {
  const c = calcMes(base(), "2026-11", "2026-11-14");
  // Internet 99,90 + Academia 90 (o aluguel já foi pago; o streaming vai na fatura) + fatura Roxo 454,60 (a Azul já foi paga)
  assert.equal(faltaPagarNoMes(c), 644.5);
});
test("marcar uma conta como paga tira o valor do falta pagar", () => {
  const st = base(); st.pagos.push({ fixo_id: "f2", mes: "2026-11-01" });
  assert.equal(faltaPagarNoMes(calcMes(st, "2026-11", "2026-11-14")), 544.6);
});
test("o calendário e o Pôr o mês em ordem usam o mesmo número", () => {
  const st = base(), c = calcMes(st, "2026-11", "2026-11-14");
  assert.equal(calendarioDoMes(st, "2026-11", "2026-11-14").aPagar, faltaPagarNoMes(c));
  assert.equal(planoDoMes(st, "2026-11", "2026-11-14").aPagar, faltaPagarNoMes(c));
});
test("sem contas, falta pagar é zero (e não quebra com dados faltando)", () => {
  assert.equal(faltaPagarNoMes(calcMes({ lancamentos: [], fixos: [], faturas: [], cartoes: [], pagos: [] }, "2026-11", "2026-11-14")), 0);
  assert.equal(faltaPagarNoMes(null), 0);
});
