// v370: a jornada e as contas andam juntas. O que acontece na jornada aparece certo em Finanças, sem duplicar.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { ganhosParaLancar, ridsDoTurno, turnoComGanhoEditado, ganhoNaoLancado, turnoDeAntes } from "../js/motorista.js";
import { resumoAnualDoMotorista } from "../js/anual.js";
import { calcMes, faltaPagarNoMes, vencimentosDoMes, contaFixaParaGasto, fraseDoCaixa, mensagemDoCaixa, rotaDoMes } from "../js/calc.js";

const app = readFileSync(new URL("../js/app.js", import.meta.url), "utf8");
const ms = (iso, h = 0, mi = 0) => new Date(`${iso}T00:00:00`).getTime() + (h * 60 + mi) * 60000;
const brl = (n) => "R$ " + Number(n).toFixed(2).replace(".", ",");

/* ---------- 1) o ganho ainda não lançado ---------- */
test("1) jornada rodando com ganho anotado: aparece como 'ainda não lançado' e não é dinheiro lançado", () => {
  const agora = ms("2026-11-14", 13);
  const ativo = { ini: ms("2026-11-14", 9), parcialApps: { uber: 120, 99: 40 }, parcial: 160 };
  const g = ganhoNaoLancado({ turnos: [], ativo, agora });
  assert.deepEqual([g.tipo, g.valor, g.rotulo], ["andamento", 160, "hoje"]);
  // o Livre só conta o que foi lançado: sem lançamento nenhum, nada entrou
  assert.equal(calcMes({ lancamentos: [], fixos: [], pagos: [], faturas: [], cartoes: [] }, "2026-11", "2026-11-14").rec, 0);
});
test("1) sem ganho anotado a faixa pergunta; encerrada sem ganho avisa; tudo lançado não mostra nada", () => {
  const agora = ms("2026-11-14", 13), ativo = { ini: ms("2026-11-14", 9) };
  assert.deepEqual([ganhoNaoLancado({ turnos: [], ativo, agora }).tipo, ganhoNaoLancado({ turnos: [], ativo, agora }).valor], ["andamento", 0]);
  const enc = { id: "t1", ini: ms("2026-11-13", 9), fim: ms("2026-11-13", 15), semGanho: true, apps: {}, parcialApps: { uber: 90 } };
  const g = ganhoNaoLancado({ turnos: [enc], ativo: null, agora });
  assert.deepEqual([g.tipo, g.valor, g.rotulo, g.turnoId], ["encerrada", 90, "ontem", "t1"]);
  assert.equal(ganhoNaoLancado({ turnos: [{ ...enc, semGanho: false, apps: { uber: 90 } }], ativo: null, agora }), null);
  assert.equal(ganhoNaoLancado({ turnos: [], ativo: null, agora }), null);
});
test("1) a tela mostra a faixa no Início e no Extrato (Finanças) e leva ao lançamento", () => {
  for (const t of ["ainda não lançado", "Quanto você fez hoje?", "Faltam os ganhos", "htmlGanhoPendente()", "abreGanhoPendente"]) assert.ok(app.includes(t), t);
  assert.match(app, /\$\{atualM && !dMot \? htmlGanhoPendente\(\) : ""\}/);        // Início de Finanças
  assert.match(app, /<\/div>\$\{htmlGanhoPendente\(\)\}`\}/);                        // Extrato
  assert.match(app, /Lançar \$\{brl\(g\.valor\)\}/);                                 // um toque lança o que foi anotado
  assert.match(app, /toastDesfazer\(`Lançado: \$\{brl\(g\.valor\)\} de hoje em Ganhos/); // com Desfazer
});

/* ---------- 2) editar / excluir a entrada do Extrato ---------- */
const turno = (extra = {}) => ({ id: "t1", ini: ms("2026-11-10", 9), fim: ms("2026-11-10", 15), pausado: 0, apps: { uber: 200, 99: 60 }, rid: "l1", ...extra });
test("2) valor editado no Extrato = ganho da jornada (repartido na mesma proporção, soma exata)", () => {
  const t2 = turnoComGanhoEditado(turno(), "2026-11-10", 300);
  assert.equal(Math.round((t2.apps.uber + t2.apps[99]) * 100) / 100, 300);
  assert.equal(t2.apps.uber, 230.77); assert.equal(t2.apps[99], 69.23);
  assert.equal(turnoComGanhoEditado(turno({ apps: { uber: 200 } }), "2026-11-10", 150).apps.uber, 150);
});
test("2) entrada excluída = a jornada volta a 'sem ganho lançado'; turno só de ganho some", () => {
  const t2 = turnoComGanhoEditado(turno(), "2026-11-10", 0);
  assert.deepEqual([t2.apps, t2.semGanho, t2.rid], [{}, true, null]);
  assert.equal(ganhoNaoLancado({ turnos: [t2], ativo: null, agora: ms("2026-11-10", 18) }).turnoId, "t1", "aparece como jornada sem ganho");
  assert.equal(turnoComGanhoEditado(turnoDeAntes({ id: "a", apps: { uber: 50 }, ini: ms("2026-11-10", 9) }), "2026-11-10", 0), null);
});
test("2) a tela liga a edição e a exclusão do Extrato à jornada, com Desfazer", () => {
  assert.match(app, /ganhoDoExtratoMudou\(antesDoEditar, x\)/);
  assert.match(app, /ganhoDoExtratoMudou\(antes, null\)/);                // apagaLancamento: todo caminho de exclusão
  assert.match(app, /religaGanho\(ganhosSoltos\.get\(id\), id, g\.id\)/);   // Desfazer religa
  assert.match(app, /sincronizaGanhoDoTurno\(t2\)/);                       // e o contrário: editar a jornada muda a entrada
});

/* ---------- 4) virada de dia, mês e ano ---------- */
test("4) 31/10 22:00 a 01/11 03:00: Uber fica em outubro, 99 em novembro, igual à Jornada", () => {
  const t = { id: "v", ini: ms("2026-10-31", 22), fim: ms("2026-11-01", 3), pausado: 0, apps: { uber: 140, 99: 90 } };
  const g = ganhosParaLancar(t);
  assert.deepEqual(g.map((x) => [x.dia, x.valor, x.descricao]), [["2026-10-31", 140, "Ganhos: Uber"], ["2026-11-01", 90, "Ganhos: 99"]]);
});
test("4) virada de ano: as entradas de Finanças somam por ano o mesmo que o Resumo do ano (IR)", () => {
  const t = { id: "v", ini: ms("2026-12-31", 22), fim: ms("2027-01-01", 3), pausado: 0, apps: { uber: 9900, 99: 100 }, km: 100 };
  const lancs = ganhosParaLancar(t).map((g, i) => ({ id: "l" + i, data: g.dia, tipo: "Receita", categoria: "Renda extra", descricao: g.descricao, forma: "", valor: g.valor }));
  const fin = (ano) => lancs.filter((x) => x.data.startsWith(ano)).reduce((s, x) => s + x.valor, 0);
  for (const ano of [2026, 2027]) {
    const r = resumoAnualDoMotorista({ st: { lancamentos: [], fixos: [] }, turnos: [t], ano });
    assert.equal(fin(String(ano)), r.ganhoApps, `ano ${ano}`);
  }
  assert.equal(fin("2026"), 9900); assert.equal(fin("2027"), 100);
  const out = calcMes({ lancamentos: lancs, fixos: [], pagos: [], faturas: [], cartoes: [] }, "2027-01", "2027-01-05");
  assert.equal(out.rec, 100);
});
test("4) turno de um dia só e 'Lançar o dia' (dia escolhido) viram uma entrada só", () => {
  assert.equal(ganhosParaLancar({ ini: ms("2026-11-10", 9), fim: ms("2026-11-10", 15), apps: { uber: 10, 99: 5 } }).length, 1);
  const manual = { ini: ms("2026-11-10", 9), fim: ms("2026-11-10", 9), diaGanho: "2026-11-09", apps: { uber: 10, 99: 5 } };
  assert.deepEqual(ganhosParaLancar(manual).map((x) => [x.dia, x.valor]), [["2026-11-09", 15]]);
  assert.deepEqual(ridsDoTurno({ rid: "a", rids: ["a", "b"] }), ["a", "b"]);
});
test("4) a Jornada e o Finanças criam a entrada pela mesma função (encerrar, editar, ganho de antes, ganho lido)", () => {
  assert.equal((app.match(/sincronizaGanhoDoTurno\(/g) || []).length >= 5, true);
});

/* ---------- 5) Entra e Previsão iguais nos dois modos ---------- */
test("5) as corridas previstas não entram na conta principal em nenhum modo", () => {
  assert.match(app, /S\.data\.corridasPrevistas = 0;/);
  assert.match(app, /entra = round2\(c\.rec\), gasto = c\.custo/);
  assert.match(app, /Só no Motorista, fora da conta acima/);
});

/* ---------- 6) pagar conta lançando gasto ---------- */
const stConta = () => ({ lancamentos: [], fixos: [{ id: "f1", tipo: "Despesa", descricao: "Aluguel", categoria: "Moradia", dia: 10, valor: 1200, desde: "2026-01-01", ate: null }, { id: "f2", tipo: "Despesa", descricao: "Streaming", categoria: "Lazer", forma: "Cartão de crédito", dia: 20, valor: 40, desde: "2026-01-01", ate: null }], pagos: [], faturas: [], cartoes: [], foraDoMes: [] });
test("6) gasto 'Aluguel' de R$ 1.300 pergunta se paga a conta Aluguel", () => {
  const cf = contaFixaParaGasto(stConta(), { tipo: "Despesa", descricao: "Aluguel", categoria: "Moradia", valor: 1300, data: "2026-10-10", forma: "Pix" });
  assert.deepEqual([cf.id, cf.nome, cf.valor, cf.diferenca, cf.chave], ["f1", "Aluguel", 1200, 100, "2026-10-01"]);
});
test("6) não pergunta: outro nome, valor muito diferente, conta já paga, cartão, entrada", () => {
  const g = (x) => ({ tipo: "Despesa", descricao: "Aluguel", categoria: "Moradia", valor: 1200, data: "2026-10-10", forma: "Pix", ...x });
  assert.equal(contaFixaParaGasto(stConta(), g({ descricao: "Mercado", categoria: "Mercado" })), null);
  assert.equal(contaFixaParaGasto(stConta(), g({ valor: 300 })), null);
  assert.equal(contaFixaParaGasto({ ...stConta(), pagos: [{ fixo_id: "f1", mes: "2026-10-01" }] }, g()), null);
  assert.equal(contaFixaParaGasto(stConta(), g({ forma: "Cartão de crédito" })), null);
  assert.equal(contaFixaParaGasto(stConta(), g({ tipo: "Receita" })), null);
  assert.equal(contaFixaParaGasto(stConta(), g({ data: "2026-09-10" })) !== null, true, "mês certo da data do gasto");
});
test("6) 'Sim' só marca paga: o mês não conta duas vezes, e o Falta pagar cai", () => {
  const st = stConta(), antes = calcMes(st, "2026-10", "2026-10-12");
  st.pagos.push({ fixo_id: "f1", mes: "2026-10-01" });                // Sim = marca paga, sem criar o gasto
  const depois = calcMes(st, "2026-10", "2026-10-12");
  assert.equal(depois.custo, antes.custo); assert.equal(faltaPagarNoMes(depois), 0);
  assert.match(app, /pagouContaPeloGasto\(row, cf\)/); assert.match(app, /Isso paga a conta \$\{esc\(cf\.nome\)\}\?/);
  assert.match(app, /pagarConta\(\{ tipo: "fixo", id: cf\.id/);       // pagarConta tem o Desfazer
});

/* ---------- 7) Contas respeita o mês escolhido ---------- */
test("7) as contas de qualquer mês somam o mesmo 'Falta pagar' do Início e do Extrato daquele mês", () => {
  const st = { ...stConta(), faturas: [{ id: "fa", cartao: "Roxo", vencimento: "2026-12-08", valor: 300, status: "Aberta" }, { id: "fb", cartao: "Azul", vencimento: "2026-12-09", valor: 80, status: "Paga" }] };
  for (const m of ["2026-11", "2026-12", "2027-01"]) {
    const soma = Math.round(vencimentosDoMes(st, m, "2027-01-02").reduce((s, x) => s + x.valor, 0) * 100) / 100;
    assert.equal(soma, faltaPagarNoMes(calcMes(st, m, "2027-01-02")), m);
  }
  assert.deepEqual(vencimentosDoMes(st, "2026-12", "2027-01-02").map((x) => x.titulo), ["Fatura Roxo", "Aluguel"]);
  assert.match(app, /contasEmLista\(S\.data, hj, \{ desde: S\.prefs\.saldoDesde, mes: S\.mes \}\)/);   // v376: a lista usa vencimentosDoMes por dentro
  assert.match(app, /function htmlFaltaPagar\(cls = "", m = S\.mes\)/);
});

/* ---------- 9) uma mensagem só para o caixa ---------- */
test("9) Finanças e Motorista usam a mesma função e a mesma frase", () => {
  const st = { lancamentos: [{ id: "e", data: "2026-10-01", tipo: "Receita", categoria: "Renda extra", descricao: "Saldo", forma: "", valor: 1000 }],
    fixos: [{ id: "a", tipo: "Despesa", descricao: "Aluguel", categoria: "Moradia", dia: 2, valor: 1200, desde: "2026-01-01", ate: null }, { id: "s", tipo: "Receita", descricao: "Salário", categoria: "Salário", dia: 5, valor: 3000, desde: "2026-01-01", ate: null }],
    pagos: [], faturas: [], cartoes: [], foraDoMes: [] };
  const fmt = { brl, mes: "outubro" };
  const f = mensagemDoCaixa(st, "2026-10-01", fmt);
  assert.equal(f.falta, true); assert.match(f.frase, /faltam R\$ 200,00 para Aluguel/);
  assert.deepEqual(f, fraseDoCaixa(rotaDoMes(st, "2026-10-01"), fmt), "mesma função, mesmo resultado");
  assert.equal(mensagemDoCaixa({ ...st, pagos: [] , lancamentos: [{ ...st.lancamentos[0], valor: 5000 }] }, "2026-10-01", fmt).falta, false);
  // o Motorista (meta "coberta") mostra a MESMA frase quando o caixa de hoje não cobre
  assert.match(app, /const cx = caixaFalta\(\);/);
  assert.match(app, /function caixaFalta\(\)/);
  assert.match(app, /if \(!motorista\) return fraseDoCaixa\(rota/);
});
