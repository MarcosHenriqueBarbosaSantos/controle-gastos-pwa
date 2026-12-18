// Ganho contado em dobro: o saque ou repasse de um ganho já lançado não soma de novo.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { calcMes, dividirSaque, entradaParecidaComGanho, comoSaque, ehSaque, SAQUE, contasPorAba, planoDoMes } from "../js/calc.js";

const HOJE = "2026-11-14";
const ganho = (id, data, valor, desc = "Ganhos: Uber + 99") => ({ id, data, tipo: "Receita", categoria: "Renda extra", descricao: desc, forma: "", valor, parcelas: 1 });
const st = () => ({ lancamentos: [ganho("g1", "2026-11-10", 200), ganho("g2", "2026-11-12", 150, "Ganhos: Uber")], fixos: [], pagos: [], faturas: [], cartoes: [], foraDoMes: [] });
const nova = (valor, descricao, extra = {}) => ({ tipo: "Receita", valor, descricao, categoria: "Renda extra", data: HOJE, forma: "", ...extra });

test("Saque Uber de até a soma dos ganhos dos últimos 7 dias parece ganho já contado", () => {
  const p = entradaParecidaComGanho(st(), nova(350, "Saque Uber"), HOJE);
  assert.deepEqual(p, { tipo: "total", naoSacado: 350, ganhos: 350, sacado: 0, saque: 350, resto: 0 });
  assert.ok(entradaParecidaComGanho(st(), nova(120, "Pix de entrega recebido"), HOJE), "palavra entrega, valor menor");
  assert.ok(entradaParecidaComGanho(st(), nova(200, "99"), HOJE), "palavra 99");
  assert.ok(entradaParecidaComGanho(st(), nova(100, "Repasse"), HOJE));
});

test("não parece quando o valor passa da soma, quando é outra palavra ou quando é gasto", () => {
  const parte = entradaParecidaComGanho(st(), nova(351, "Saque Uber"), HOJE);
  assert.equal(parte.tipo, "parte", "passou do que foi ganho: divide (v370)"); assert.equal(parte.saque, 350); assert.equal(parte.resto, 1);
  assert.equal(entradaParecidaComGanho(st(), nova(100, "Salário"), HOJE), null, "sem palavra de app ou saque");
  assert.equal(entradaParecidaComGanho(st(), { ...nova(100, "Saque Uber"), tipo: "Despesa" }, HOJE), null);
  assert.equal(entradaParecidaComGanho({ ...st(), lancamentos: [] }, nova(100, "Saque Uber"), HOJE), null, "nenhum ganho lançado");
});

test("v370: o ganho vale por 31 dias: saque feito 8 dias depois ainda é saque; de 40 dias atrás já não", () => {
  const s = st(); s.lancamentos = [ganho("g0", "2026-11-06", 500)];   // 8 dias antes de 14/11
  assert.ok(entradaParecidaComGanho(s, nova(100, "Saque Uber"), HOJE));
  s.lancamentos = [ganho("g0", "2026-10-05", 500)];
  assert.equal(entradaParecidaComGanho(s, nova(100, "Saque Uber"), HOJE), null);
});

test("o nome do app dos ganhos também vale (inDrive), sem a palavra saque", () => {
  const s = st(); s.lancamentos = [ganho("g3", "2026-11-13", 80, "Ganhos: inDrive")];
  assert.ok(entradaParecidaComGanho(s, nova(80, "Pix indrive"), HOJE));
});

test("saque marcado não soma: Início, Extrato e Planejar mostram o mesmo total do mês, e o saque fica no Extrato", () => {
  const s = st(), antes = calcMes(s, "2026-11", HOJE);
  const saque = { id: "s1", ...comoSaque(nova(350, "Saque Uber")) };
  assert.equal(saque.forma, SAQUE); assert.ok(ehSaque(saque));
  s.lancamentos.push(saque);
  const c = calcMes(s, "2026-11", HOJE);
  assert.equal(c.rec, antes.rec); assert.equal(c.rec, 350);          // só os ganhos
  assert.equal(c.saldo, antes.saldo);
  assert.ok(!c.it.some((x) => x.id === "s1")); assert.deepEqual(c.saques.map((x) => x.id), ["s1"]);   // o Extrato lista c.saques junto de c.it
  assert.equal(planoDoMes(s, "2026-11", HOJE).entradas, 350);
  assert.equal(contasPorAba(c, HOJE).mes.entradas.total, 0);
});

test("sem a marca (Não, é outro dinheiro) a entrada soma normalmente", () => {
  const s = st(); s.lancamentos.push({ id: "e1", ...nova(100, "Pix Uber Eats de um amigo") });
  assert.equal(calcMes(s, "2026-11", HOJE).rec, 450);
});

test("um saque já feito reduz o que ainda não foi sacado: o mesmo dinheiro não vira dois saques", () => {
  const s = st(); s.lancamentos.push({ id: "s1", ...comoSaque(nova(300, "Saque Uber")) });
  const p3 = entradaParecidaComGanho(s, nova(300, "Saque Uber"), HOJE);
  assert.equal(p3.tipo, "parte", "sobram só 50: 50 é saque e 250 é entrada nova"); assert.equal(p3.saque, 50); assert.equal(p3.resto, 250);
  const p = entradaParecidaComGanho(s, nova(50, "Saque Uber"), HOJE);
  assert.deepEqual(p, { tipo: "total", naoSacado: 50, ganhos: 350, sacado: 300, saque: 50, resto: 0 });
});

test("a descrição que a pessoa já respondeu 'não é saque' não é perguntada de novo", () => {
  assert.equal(entradaParecidaComGanho(st(), nova(100, "Saque Uber"), HOJE, { naoPerguntar: ["saque uber"] }), null);
  assert.equal(entradaParecidaComGanho(st(), nova(100, "Saque Uber"), HOJE, { naoPerguntar: ["outra coisa"] }) !== null, true);
});

// Trava no código: a pergunta, os dois botões, o rótulo do Extrato e o Desfazer do lançamento.
const app = readFileSync(new URL("../js/app.js", import.meta.url), "utf8");
test("a tela pergunta, rotula no Extrato e deixa desfazer", () => {
  for (const t of ["Esse dinheiro já foi contado nos ganhos. É um saque?", "Sim, é saque (não somar de novo)", "Não, é outro dinheiro", "Saque (já contado)"]) assert.ok(app.includes(t), t);
  assert.match(app, /entradaParecidaComGanho\(\{ lancamentos: \[\.\.\.S\.data\.lancamentos, \.\.\.extras\] \}, row, dRef/); assert.match(app, /decideSaque\(linhaParaGravar\(i\), rows\)/);   // o aviso do banco também pergunta
  assert.match(app, /\.\.\.c\.it, \.\.\.c\.saques/);                       // o Extrato lista o saque
  assert.match(app, /aposLancar\(flash\.textContent[^\n]*\n?[^\n]*envio\.then/);        // o lançamento (e o saque) sai pelo mesmo Desfazer de sempre
  assert.match(app, /ehSaque\(x\) && tipo === "Receita" \? SAQUE/);        // editar não tira a marca
});

test("v370: Transferência, e a divisão em saque + entrada nova", () => {
  const s = st();
  assert.ok(entradaParecidaComGanho(s, nova(400, "Transferência Nubank"), HOJE), "transferência pergunta");
  assert.equal(entradaParecidaComGanho(s, nova(400, "Salário"), HOJE), null);
  const par = entradaParecidaComGanho(s, nova(400, "Transferência Nubank"), HOJE);
  assert.equal(par.tipo, "parte");
  const linhas = dividirSaque(nova(400, "Transferência Nubank"), par);
  assert.deepEqual(linhas.map((l) => [l.forma, l.valor]), [[SAQUE, 350], ["", 50]]);
  s.lancamentos.push(...linhas.map((l, i) => ({ id: "n" + i, ...l })));
  const c = calcMes(s, "2026-11", HOJE);
  assert.equal(c.rec, 400, "350 de ganhos + 50 novos, sem contar o saque de novo");
  assert.equal(entradaParecidaComGanho(s, nova(10, "Saque Uber"), HOJE), null, "já foi tudo sacado");
  assert.deepEqual(dividirSaque(nova(100, "x"), null, "outro").map((l) => l.forma), [""], "Não = entrada normal");
});
