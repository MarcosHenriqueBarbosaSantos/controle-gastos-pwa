// v365: itens do teste "como usuário de finanças" (v363). Cada teste reproduz o problema e prova a correção.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { calcMes, contasEmAtraso, noCartaoDoMes, fechamentoDoMes, quandoOsDinheiroAcaba, estadoDoMes, rotaDoMes, planoDoMes, apertoAteAEntrada } from "../js/calc.js";
import { demoSeed } from "../js/store.js";

const app = fs.readFileSync(new URL("../js/app.js", import.meta.url), "utf8");
const demo = (hoje) => { let n = 0; return demoSeed(hoje)(() => "id" + n++); };
const L = (data, valor, desc = "x") => ({ id: data + valor + desc, data, descricao: desc, tipo: "Despesa", categoria: "Mercado", forma: "Pix", valor });
const base = () => ({ lancamentos: [], pagos: [], faturas: [], cartoes: [], fixos: [] });
const fx = (id, tipo, dia, valor, desc) => ({ id, tipo, descricao: desc, categoria: tipo === "Receita" ? "Salário" : "Moradia", dia, valor, forma: "Pix", desde: "2026-01-01" });

/* ---------- 1) uma só resposta sobre o fim do mês ---------- */
test("1) o mês termina em UM número: 'acaba dia X', 'devem sobrar' e 'Pôr o mês em ordem' não se contradizem", () => {
  // Uma geladeira de R$ 900 não é ritmo: a previsão não a repete, e o caminho dia a dia também não.
  const st = base();
  st.fixos.push(fx("r", "Receita", 5, 3000, "Salário"), fx("a", "Despesa", 20, 1200, "Aluguel"));
  st.lancamentos.push(...[1, 3, 5, 7, 9, 11].map((d) => L(`2026-12-${String(d).padStart(2, "0")}`, 40)), L("2026-12-08", 900, "geladeira"));
  const hj = "2026-12-17", c = calcMes(st, "2026-12", hj), f = fechamentoDoMes(st, "2026-12", hj), ac = quandoOsDinheiroAcaba(st, hj);
  assert.equal(f.sobra, true);
  assert.equal(ac.diaZero, null, "antes dizia 'o dinheiro acaba dia 27' com sobra prevista");
  assert.ok(Math.abs(ac.minimo.saldo - f.valor) < 0.05, "o fim do caminho dia a dia é a sobra prevista");
  assert.equal(estadoDoMes(c).projSobra, f.valor);
  assert.match(f.frase, /devem sobrar R\$ 462 no fim de dezembro/);
  // a mesma frase em Início, Entenda esse número, Contas, calendário e Pôr o mês em ordem
  assert.ok((app.match(/fechamentoDoMes\(/g) || []).length >= 5);
  assert.ok(!/O dinheiro não chega ao fim do mês: faltam/.test(app));
  assert.ok(!/está fechando com sobra\. Esse é o caminho/.test(app));
  assert.ok(!/devem sobrar \$\{brl0\(est\.projSobra\)\} no fim de/.test(app));
});
test("1) mês que de fato falta: acaba no dia X e a frase diz o mesmo número em todo lugar", () => {
  const st = base();
  st.fixos.push(fx("r", "Receita", 5, 3000, "Salário"), fx("a", "Despesa", 20, 1200, "Aluguel"));
  st.lancamentos.push(...[2, 4, 6, 8, 10, 12, 14, 16].map((d) => L(`2026-12-${String(d).padStart(2, "0")}`, 200)));
  const hj = "2026-12-17", f = fechamentoDoMes(st, "2026-12", hj), ac = quandoOsDinheiroAcaba(st, hj);
  assert.equal(f.sobra, false);
  assert.ok(ac.diaZero);
  assert.ok(f.frase.includes(`dia ${ac.diaZero.slice(8, 10)}`) && /no vermelho/.test(f.frase));
  assert.ok(Math.abs(ac.minimo.saldo - f.valor) < 0.05);
});
test("1) em qualquer dia, 'o dinheiro acaba' só aparece quando a previsão também falta (ou é um aperto até a próxima entrada)", () => {
  for (let d = 2; d <= 28; d++) {
    const hj = `2026-11-${String(d).padStart(2, "0")}`, st = demo(hj), f = fechamentoDoMes(st, "2026-11", hj), ac = quandoOsDinheiroAcaba(st, hj);
    if (ac.diaZero && !apertoAteAEntrada(ac)) assert.equal(f.sobra, false, `contradição em ${hj}`);
    if (f.sobra && !apertoAteAEntrada(ac)) assert.equal(ac.diaZero, null, `contradição em ${hj}`);
    assert.equal(estadoDoMes(calcMes(st, "2026-11", hj)).projSobra, round(f.valor - (calcMes(st, "2026-11", hj).entraPrevisto || 0)) + 0);
    const rota = rotaDoMes(st, hj);
    assert.equal(rota.mediaDia, ac.mediaDia, "a rota e o 'dinheiro acaba' usam o mesmo ritmo");
  }
});
test("1) Pôr o mês em ordem no mês atual usa a previsão, não o saldo de hoje", () => {
  const st = base();
  st.fixos.push(fx("r", "Receita", 5, 3000, "Salário"), fx("a", "Despesa", 20, 1200, "Aluguel"));
  st.lancamentos.push(...[2, 4, 6, 8, 10, 12, 14, 16].map((d) => L(`2026-12-${String(d).padStart(2, "0")}`, 200)));
  const p = planoDoMes(st, "2026-12", "2026-12-17");
  assert.ok(p.saldoDoMes >= 0, "hoje o saldo ainda é positivo (por isso a tela dizia 'fechando com sobra')");
  assert.equal(fechamentoDoMes(st, "2026-12", "2026-12-17").sobra, false);
});
const round = (v) => Math.round(v * 100) / 100;

/* ---------- 2) compra no cartão fica à vista ---------- */
test("2) compra no cartão: a linha 'No cartão, vem em dezembro: R$ X' existe e a conta do mês não muda", () => {
  const st = base();
  st.cartoes = [{ id: "k", nome: "Roxo", fechamento: 10, vencimento: 17, limite: 3000 }];
  st.fixos.push(fx("r", "Receita", 5, 3000, "Salário"));
  const antes = calcMes(st, "2026-11", "2026-11-20");
  st.lancamentos.push({ id: "c1", data: "2026-11-18", descricao: "Tênis", tipo: "Despesa", categoria: "Roupas", forma: "Cartão de crédito", cartao_id: "k", parcelas: 3, valor: 300 },
    { id: "c2", data: "2026-11-19", descricao: "Mercado", tipo: "Despesa", categoria: "Mercado", forma: "Cartão de crédito", cartao_id: "k", parcelas: 1, valor: 150.5 });
  const dep = calcMes(st, "2026-11", "2026-11-20");
  assert.equal(dep.custo, antes.custo, "a regra de contagem não mudou");
  const k = noCartaoDoMes(st, "2026-11", (v) => "R$ " + v.toFixed(2).replace(".", ","));
  assert.deepEqual(k.itens, [{ mes: "2026-12", valor: 250.5 }]);   // 100 da primeira parcela do tênis + 150,50 do mercado
  assert.equal(k.frase, "No cartão, vem em dezembro: R$ 250,50");
  assert.equal(noCartaoDoMes(st, "2026-10").frase, "", "sem compra no cartão, sem linha");
  // Início e Extrato montam a linha pela mesma função
  assert.ok((app.match(/fraseNoCartao\(/g) || []).length >= 3);
});
test("2) mês futuro não diz '100% livre' (o anel só existe no mês em andamento e nos passados)", () => {
  assert.match(app, /c\.fase !== "futuro" \? anelDoLivre\(usado, tempo\)/);
});

/* ---------- 3) Desfazer na caixinha redesenha e avisa ---------- */
test("3) Desfazer ao guardar na caixinha redesenha a tela e avisa 'Desfeito'", () => {
  const f = app.slice(app.indexOf("async function guardaNaCaixinha"), app.indexOf("function guardarRapido"));
  assert.match(f, /toastDesfazer\([\s\S]*?apagaLancamento\(x\.id\); render\(\); toast\("Desfeito\."\)/);
  const r = app.slice(app.indexOf("Guardado na ${NOME_RESERVA_CARRO}"), app.indexOf("Guardado na ${NOME_RESERVA_CARRO}") + 260);
  assert.match(r, /render\(\); toast\("Desfeito\."\)/);
});

/* ---------- 4) conta fixa nova com vencimento já passado: pergunta antes de chamar de atrasada ---------- */
test("4) conta fixa nova que venceu no mês vira atrasada na hora; o app pergunta 'Já pagou este mês?' (Sim marca como paga)", () => {
  const st = base(), hj = "2026-12-17";
  st.fixos.push({ ...fx("novo", "Despesa", 5, 800, "Aluguel"), desde: "2026-12-01" });
  let at = contasEmAtraso(st, hj);
  assert.deepEqual(at.itens.map((x) => [x.id, x.mes]), [["novo", "2026-12"]], "sem a pergunta, a conta nasce atrasada");
  const x = at.itens[0];
  st.pagos.push({ fixo_id: x.id, mes: x.chave });   // o que o 'Sim' grava
  assert.equal(contasEmAtraso(st, hj).itens.length, 0);
  // a pergunta existe no formulário de Contas fixas e no cadastro inicial
  assert.match(app, /async function perguntaJaPagou/);
  assert.ok((app.match(/perguntaJaPagou\(/g) || []).length >= 3);
  assert.match(app, /<h3>Já pagou este mês\?<\/h3>/);
});

/* ---------- 5, 6) formulário de cartão e barra de baixo (CSS) ---------- */
const css = fs.readFileSync(new URL("../css/style.css", import.meta.url), "utf8");
test("5) 'Adicionar outro cartão' usa a largura toda, como o cadastro inicial (a grade de duas colunas do .novo-cartao não espreme mais o formulário)", () => {
  assert.match(css, /\.novo-cartao:has\(>#formK\)\{display:block\}/);
  assert.match(css, /\.novo-cartao>#formK\{[^}]*width:100%/);
  // é o mesmo formulário (#formK) com ou sem cartão já cadastrado
  assert.match(app, /<details class="novo-cartao"><summary>Adicionar outro cartão<\/summary>`[^]*?<form class="addrow kc" id="formK"/);
});
test("6) a barra de baixo fica à vista em Planejar, Cartões e Contas fixas", () => {
  assert.ok(!/data-tab="c"\],\[data-tab="f"\],\[data-tab="m"\]\)\) \.bnav/.test(css), "ainda esconde a barra nas telas c, f e m");
  assert.ok(!/\[data-tab="c"\],\[data-tab="f"\],\[data-tab="m"\],\[data-tab="mot"\]/.test(css), "ainda tira o espaço da barra nessas telas");
  assert.match(css, /body:has\(#app\[data-view="analise"\]\) \.bnav\{display:none!important\}/);
});

/* ---------- 7) rótulos de Contas ---------- */
test("7) Contas: 'Do mês' e 'Total acumulado' deixam claro de qual atraso é cada número; encerrar tem um nome só", () => {
  assert.match(app, /Do mês: \$\{atras\.length\}/);
  assert.match(app, /Total acumulado\. Toque para resolver/);
  assert.ok(!/<span>Toque para resolver<\/span><\/span><b class="ocultavel">\$\{brl\(emAtraso\.total\)\}/.test(app));
  assert.match(app, /data-pf="nao">Não, encerrar</);
  assert.match(app, /toque em <b>Editar<\/b> e depois em <b>Encerrar<\/b>|Toque em <b>Editar<\/b> e depois em <b>Encerrar<\/b>/);
});

/* ---------- 8) lançar: forma e categoria em chips no resumo ---------- */
test("8) Lançar: categoria, forma e dia já escolhidos aparecem como chips no resumo, antes de salvar", () => {
  const f = app.slice(app.indexOf("function resumoDoLancar"), app.indexOf('$("fResumo")?.addEventListener'));
  assert.match(f, /resumo-chip/);
  assert.match(f, /\[cat, forma, dia\]/);
  assert.match(css, /\.resumo-chip\.cat\{/);
});

/* ---------- 9) Mercado ---------- */
test("9) Mercado: o redesenho espera o dedo soltar (o 1º toque na bolinha não se perde) e item sem preço avisa 'fora do total'", () => {
  const m = app.slice(app.indexOf("function mercado()"));
  assert.match(m, /let apertando = false/);
  assert.match(m, /document\.addEventListener\("pointerup", roda/);
  assert.match(m, /"item sem preço" : "itens sem preço"\}, fora do total/);
  assert.ok(!/está sem preço e não entra/.test(m));
});
