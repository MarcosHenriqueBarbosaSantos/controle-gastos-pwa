// v381 (P1 da revisão v380): Lançar abre em Contas, "Livre para gastar" com uma conta só e cartão que bate com a fatura.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { calcMes, sobraDoMes, livreParaGastar, noCartaoDoMes, faturasDoMes, fraseDoCaixa, rotaDoMes } from "../js/calc.js";

const ler = (f) => fs.readFileSync(new URL(`../${f}`, import.meta.url), "utf8");
const app = ler("js/app.js"), css = ler("css/style.css");
const base = () => ({ lancamentos: [], pagos: [], faturas: [], cartoes: [], fixos: [] });
const brl = (v) => "R$ " + v.toFixed(2).replace(".", ",");

test("1) Lançar (+) abre também na tela Contas: a regra que esconde a caixa só vale com a tela de Lançar fechada", () => {
  assert.match(css, /body:not\(\.lancando\) \.wrap\[data-view="contas"\] \.panel\.quick\{display:none!important\}/);
  assert.doesNotMatch(css, /,\.wrap\[data-view="contas"\] \.panel\.quick\{display:none!important\}/, "a regra solta, sem a trava, não pode voltar");
});

test("2) 'Livre para gastar' é uma conta só (livreParaGastar = sobraDoMes.resta) e tem um nome só nas telas", () => {
  const st = base();
  st.fixos.push({ id: "r", tipo: "Receita", descricao: "Salário", categoria: "Salário", dia: 5, valor: 3900, forma: "Pix", desde: "2026-01-01" },
    { id: "a", tipo: "Despesa", descricao: "Aluguel", categoria: "Moradia", dia: 20, valor: 1100, forma: "Pix", desde: "2026-01-01" });
  st.lancamentos.push({ id: "l1", data: "2026-11-02", descricao: "Mercado", tipo: "Despesa", categoria: "Mercado", forma: "Pix", valor: 600 });
  const c = calcMes(st, "2026-11", "2026-11-14");
  assert.equal(livreParaGastar(c), sobraDoMes(c).resta);
  assert.equal(livreParaGastar(c), 2200);
  assert.equal(livreParaGastar(c, 200), 2000, "com as metas das caixinhas contadas, a conta é a mesma do Planejar");
  // Início e Planejar: mesmo nome, mesma conta (com as metas, se a pessoa pediu)
  assert.match(app, /const sb = sobraDoMes\(c, metasNaContaDoMes\(c\)\)/);
  assert.match(app, /Livre para gastar em \$\{mes\}: \$\{brl\(s\.resta\)\}/);
  assert.doesNotMatch(app, /Restam para viver|Sobra para viver|O que sobra para viver/);
});

test("2) a frase do caixa não traz um segundo 'livre para gastar'; os saldos do dia a dia se chamam 'Em caixa'", () => {
  const st = base();
  st.fixos.push({ id: "r", tipo: "Receita", descricao: "Salário", categoria: "Salário", dia: 5, valor: 3900, forma: "Pix", desde: "2026-01-01" },
    { id: "a", tipo: "Despesa", descricao: "Internet", categoria: "Contas da casa", dia: 20, valor: 100, forma: "Pix", desde: "2026-01-01" });
  const f = fraseDoCaixa(rotaDoMes(st, "2026-11-14"), { brl, mes: "novembro" });
  assert.equal(f.falta, false);
  assert.doesNotMatch(f.frase + f.sub, /livres para gastar|R\$ \d/);
  assert.match(app, /Em caixa: <b class="ocultavel">/);
  assert.match(app, /Em caixa neste dia: /);
  assert.doesNotMatch(app, /Neste dia sobram/);
});

test("2) 'Falta pagar' é só um número: as abas Do mês e Do dia a dia dizem 'A pagar nesta lista'", () => {
  assert.equal((app.match(/"Pago", "A pagar nesta lista"/g) || []).length, 2);
  assert.equal((app.match(/htmlResumoConta\([^)]*"Falta pagar"/g) || []).length, 1, "só Previstas usa 'Falta pagar'");
});

test("3) 'No cartão, vem em dezembro' mostra o valor da FATURA (com a parcela do mês passado), o mesmo do cartão do Início", () => {
  const st = base();
  st.cartoes = [{ id: "k", nome: "Roxo", fechamento: 1, vencimento: 8, limite: 3000 }];
  st.lancamentos.push(
    { id: "t", data: "2026-10-05", descricao: "Tênis", tipo: "Despesa", categoria: "Roupas", forma: "Cartão de crédito", cartao_id: "k", parcelas: 3, valor: 359.7 },
    { id: "d", data: "2026-11-09", descricao: "Delivery", tipo: "Despesa", categoria: "Alimentação", forma: "Cartão de crédito", cartao_id: "k", parcelas: 1, valor: 334.7 - 119.9 });
  const k = noCartaoDoMes(st, "2026-11", brl);
  const fatura = faturasDoMes(st, "2026-12").reduce((t, f) => t + f.valor, 0);
  assert.equal(k.itens.length, 1);
  assert.equal(k.itens[0].valor, Math.round(fatura * 100) / 100, "o mesmo valor do cartão");
  assert.ok(k.itens[0].valor > 214.8, "inclui a parcela do tênis, não só as compras de novembro");
});
