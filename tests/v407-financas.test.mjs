// v407, Finanças: o mesmo número em todas as telas, entrada que atrasou, compra parcelada e a falta até o salário.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { calcMes, sobraDoMes, podeGastarHoje, gastoAVistaDoDia, prendeVezes, ocorrencias, entradaParaConfirmar, parcelasDaCompra, faturasDoMes, rotaDoMes, fraseDoCaixa, quandoOsDinheiroAcaba, apertoAteAEntrada, faltaPagarNoMes, listaDeContas, contasPorAba, valorDasParcelas, COMUM_DO_CASAL, juntaPrefsDoCasal } from "../js/calc.js";
const app = readFileSync(new URL("../js/app.js", import.meta.url), "utf8");
const K = { id: "k", nome: "Azul", fechamento: 25, vencimento: 5 };
const st = (o = {}) => ({ lancamentos: [], fixos: [], pagos: [], faturas: [], cartoes: [], ...o });
const sal = (valor = 3000, dia = 5) => ({ id: "sal", tipo: "Receita", descricao: "Salário", categoria: "Salário", dia, valor, desde: "2026-11-01", ate: null });
const conta = (id, dia, valor, desde = "2026-11-01") => ({ id, tipo: "Despesa", descricao: id, categoria: "Moradia", dia, valor, forma: "Pix", desde, ate: null });
const gasto = (id, data, valor, o = {}) => ({ id, data, descricao: id, tipo: "Despesa", categoria: "Outros", forma: "Pix", valor, ...o });

test("a parte de hoje sai do mesmo Livre do mês, também com as metas na conta", () => {
  for (const [hoje, metas] of [["2026-11-14", 0], ["2026-11-14", 400], ["2026-12-31", 0], ["2026-12-01", 120], ["2026-11-30", 0], ["2027-02-28", 50]]) {
    const s = st({ fixos: [sal(), conta("Aluguel", 31, 1000)], lancamentos: [gasto("a", hoje, 30), gasto("b", hoje.slice(0, 8) + "01", 200)] });
    const c = calcMes(s, hoje.slice(0, 7), hoje), hj = gastoAVistaDoDia(s, hoje), pg = podeGastarHoje(c, hj, metas), livre = sobraDoMes(c, metas).resta;
    assert.ok(Math.abs(pg.fatia * pg.restam - (livre + hj)) <= 0.01 * pg.restam, `${hoje}: ${pg.fatia} x ${pg.restam} = ${livre} + ${hj}`);
    assert.equal(faltaPagarNoMes(c), 1000);
    assert.equal(listaDeContas(s, hoje).itens.filter((x) => x.estado !== "paga" && x.mes === hoje.slice(0, 7)).reduce((t, x) => t + x.valor, 0), 1000);
    assert.equal(contasPorAba(c, hoje).previstas.falta, 1000);
  }
});
test("app: nenhuma tela faz a parte de hoje por conta própria, e a animação termina no número da tela", () => {
  assert.equal((app.match(/podeGastarHoje\(/g) || []).length, 1, "só a função cabeHoje");
  assert.match(app, /contaValor\(\$\("resumo"\)\.querySelector\('\.hero \.v\[data-det="saldo"\]'\), Math\.abs\(sb\.resta\)\)/);
  assert.match(app, /pg = soTemEntrada\(c\) \? null : diaDoInicio\(c\)/);
});
test("falta até o salário: conta tudo que vence antes dele, igual ao aperto", () => {
  const s = st({ fixos: [sal(3000, 25), conta("Aluguel", 18, 1000)], lancamentos: [gasto("a", "2026-11-02", 200)] }), hoje = "2026-11-14";
  const f = fraseDoCaixa(rotaDoMes(s, hoje), { brl: (v) => `R$${v}`, mes: "novembro" });
  assert.match(f.frase, /^Faltam R\$1200 até entrar Salário, dia 25\.$/);
  assert.equal(apertoAteAEntrada(quandoOsDinheiroAcaba(s, hoje)).falta, 1200);
});
test("entrada que atrasou: muda só o dia daquele mês, e o caixa espera por ela", () => {
  const f = sal(), s = st({ fixos: [f, conta("Aluguel", 20, 1000)] });
  assert.equal(entradaParaConfirmar(s, "2026-11-04"), null);
  assert.equal(entradaParaConfirmar(s, "2026-11-05").id, "sal"); assert.equal(entradaParaConfirmar(s, "2026-11-10").id, "sal"); assert.equal(entradaParaConfirmar(s, "2026-11-11"), null);
  assert.equal(entradaParaConfirmar(s, "2026-11-06", ["sal|2026-11-01|2026-11-05"]), null);
  assert.equal(entradaParaConfirmar({ ...s, foraDoMes: ["sal|2026-11-01"] }, "2026-11-06"), null);
  assert.equal(quandoOsDinheiroAcaba(s, "2026-11-07").saldoHoje, 3000);
  prendeVezes(s.fixos, {}, { "sal|2026-11-01": "2026-11-25" });
  assert.deepEqual(["2026-11", "2026-12"].map((m) => ocorrencias(s.fixos, m, "Receita")[0].data), ["2026-11-25", "2026-12-05"]);
  assert.equal(calcMes(s, "2026-11", "2026-11-07").rec, 3000); assert.equal(quandoOsDinheiroAcaba(s, "2026-11-07").saldoHoje, 0);
  assert.equal(entradaParaConfirmar(s, "2026-11-25", ["sal|2026-11-01|2026-11-05"]).data, "2026-11-25");   // no dia novo, pergunta de novo
  assert.ok(!JSON.stringify(f).includes("datas"));
  prendeVezes(s.fixos, {}, { "sal|2026-11-01": "2026-12-02" }); assert.equal(ocorrencias(s.fixos, "2026-11", "Receita")[0].data, "2026-11-05");   // outro mês não vale
  prendeVezes(s.fixos, {}, {}); assert.equal(ocorrencias(s.fixos, "2026-11", "Receita")[0].data, "2026-11-05");
  assert.ok(COMUM_DO_CASAL.includes("dataDaVez")); assert.deepEqual(juntaPrefsDoCasal({ dataDaVez: { a: 1 } }, { dataDaVez: { b: 2 } }).dataDaVez, { b: 2, a: 1 });
});
test("compra parcelada: antecipar e cancelar não mudam as faturas que já fecharam", () => {
  const x = gasto("Geladeira", "2026-09-20", 1000, { forma: "Cartão de crédito", cartao_id: "k", parcelas: 10 }), hoje = "2026-11-14";
  const p = parcelasDaCompra(K, x, hoje);
  assert.deepEqual([p.cobradas, p.ficam, p.nResta, p.resta, p.nSome, p.some, p.aberta], [2, 3, 7, 700, 8, 800, "2026-12"]);
  const v = (l, m) => faturasDoMes(st({ cartoes: [K], lancamentos: l }), m).reduce((t, f) => t + f.valor, 0), ms = ["2026-10", "2026-11", "2026-12", "2027-01", "2027-07"];
  assert.deepEqual(ms.map((m) => v([x], m)), [100, 100, 100, 100, 100]);
  const ant = [{ ...x, valor: p.valorFicam, parcelas: p.ficam }, gasto("antecipada", hoje, p.resta, { forma: "Cartão de crédito", cartao_id: "k", parcelas: 1 })];
  assert.deepEqual(ms.map((m) => v(ant, m)), [100, 100, 800, 0, 0]);
  assert.deepEqual(ms.map((m) => v([{ ...x, valor: p.valorCobrado, parcelas: p.cobradas }], m)), [100, 100, 0, 0, 0]);
  assert.equal(parcelasDaCompra(K, { ...x, parcelas: 1 }, hoje), null); assert.equal(parcelasDaCompra(null, x, hoje), null);
  assert.equal(parcelasDaCompra(K, x, "2027-12-01").nSome, 0);   // tudo já cobrado
  assert.equal(parcelasDaCompra({ ...K, fechamento: 14, vencimento: 24 }, { ...x, data: hoje }, hoje).cobradas, 0);   // comprou no dia em que fecha: é da próxima
  const q = parcelasDaCompra(K, { ...x, valor: 100, parcelas: 3 }, hoje); assert.equal(Math.round((q.valorFicam + q.resta) * 100), 10000); assert.equal(valorDasParcelas(100, 3)[0], q.valorCobrado - 33.33);
});
