// Fatura paga não muda, o que faltou vai para a próxima, valor só de um mês e encerrar sem apagar o que foi pago.
import test from "node:test";
import assert from "node:assert/strict";
import { faturasDoMes, faturasAte, prendeVezes, ocorrencias, encerraDesde, calcMes, mesesDaFixa } from "../js/calc.js";
const K = { id: "k", nome: "Nu", fechamento: 25, vencimento: 5, limite: 5000 };
const st = (o = {}) => ({ lancamentos: [], fixos: [], pagos: [], faturas: [], cartoes: [K], reservas: [], ...o });
const compra = (id, valor, data, parcelas = 1) => ({ id, tipo: "Despesa", forma: "Cartão de crédito", cartao_id: "k", valor, data, parcelas, descricao: id, categoria: "Mercado" });
const F = (s, m) => faturasDoMes(s, m)[0], paga = (m) => ({ id: "r" + m, cartao_id: "k", cartao: "Nu", vencimento: `${m}-05`, valor: 0, status: "Paga", valor_fixo: false });

test("fatura paga fica com o valor pago; a diferença aparece na próxima e o total fecha", () => {
  const s = st({ lancamentos: [compra("a", 300, "2026-10-01"), compra("b", 200, "2026-10-02")], faturas: [paga("2026-11")], faturaPaga: { "k|2026-11": { v: 500, c: 500 } } });
  assert.equal(F(s, "2026-11").valor, 500); assert.equal(F(s, "2026-12"), undefined);
  s.lancamentos.push(compra("c", 50, "2026-10-03")); assert.equal(F(s, "2026-11").valor, 500); assert.equal(F(s, "2026-12").valor, 50); assert.equal(F(s, "2026-12").itens[0].origem, "resto");
  s.lancamentos[0].parcelas = 3; assert.equal(F(s, "2026-11").valor, 500);
  assert.equal(["2026-11", "2026-12", "2027-01"].reduce((t, m) => t + faturasDoMes(s, m).reduce((a, f) => a + f.itens.filter((i) => i.origem !== "resto").reduce((x, i) => x + i.valor, 0), 0), 0), 550);
  s.foraDoMes = ["resto|k|2026-12"]; assert.equal(F(s, "2026-12").valor, 100);
});
test("pagou só uma parte: o resto entra na próxima e segue se ela também ficar em parte", () => {
  const s = st({ lancamentos: [compra("a", 500, "2026-10-01"), compra("b", 100, "2026-10-28")], faturas: [paga("2026-11")], faturaPaga: { "k|2026-11": { v: 200, c: 200 } } });
  assert.equal(F(s, "2026-11").valor, 200); assert.equal(F(s, "2026-12").valor, 400);
  s.faturas.push(paga("2026-12")); s.faturaPaga["k|2026-12"] = { v: 150, c: 150 }; assert.equal(F(s, "2027-01").valor, 250);
  assert.deepEqual(faturasAte(s, "2027-01").map((f) => f.valor), [200, 150, 250]);
  s.faturas[1].status = "Aberta"; assert.equal(F(s, "2026-12").valor, 400);
});
test("o banco cobrou menos: nada vai para a próxima", () => {
  const s = st({ lancamentos: [compra("a", 500, "2026-10-01")], faturas: [paga("2026-11")], faturaPaga: { "k|2026-11": { v: 480, c: 500 } } });
  assert.equal(F(s, "2026-11").valor, 480); assert.equal(F(s, "2026-12"), undefined);
});
test("valor que veio diferente vale só naquele mês, em todas as contas, e não vai junto na gravação", () => {
  const f = { id: "luz", tipo: "Despesa", descricao: "Luz", categoria: "Casa", valor: 100, dia: 10, desde: "2026-01-01", forma: "Pix" }, s = st({ fixos: [f], cartoes: [] });
  prendeVezes(s.fixos, { "luz|2026-11-01": 137.5 });
  assert.equal(ocorrencias(s.fixos, "2026-11")[0].valor, 137.5); assert.equal(ocorrencias(s.fixos, "2026-12")[0].valor, 100); assert.equal(f.valor, 100); assert.equal("vezes" in { ...f }, false);
  assert.equal(calcMes(s, "2026-11", "2026-11-12").custo - calcMes(s, "2026-10", "2026-11-12").custo, 37.5); assert.equal(mesesDaFixa(s, "luz", "2026-11-12").find((x) => x.mes === "2026-11").valor, 137.5);
  prendeVezes(s.fixos, {}); assert.equal(ocorrencias(s.fixos, "2026-11")[0].valor, 100);
});
test("encerrar conta já paga vale do mês seguinte", () => {
  const s = st({ fixos: [{ id: "a", tipo: "Despesa", valor: 10, dia: 5, desde: "2026-01-01" }], pagos: [{ fixo_id: "a", mes: "2026-11-01" }] });
  assert.equal(encerraDesde(s, "a", "2026-11", "2026-11-12"), "2026-12"); assert.equal(encerraDesde(s, "a", "2026-12", "2026-11-12"), "2026-12");
});
