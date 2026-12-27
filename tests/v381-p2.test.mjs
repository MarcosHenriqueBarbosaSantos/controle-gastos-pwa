// v381 (P2 da revisão v380): letra Maior, mínimo por hora, texto do combustível, jornada, Adiar com data, Contas, primeiro uso, tablet.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { ritmoAoVivo, POR_HORA_LIVRE, FAIXAS_PADRAO } from "../js/motorista.js";
import { calcMes, soTemEntrada } from "../js/calc.js";

const ler = (f) => fs.readFileSync(new URL(`../${f}`, import.meta.url), "utf8");
const app = ler("js/app.js"), css = ler("css/style.css"), tech = ler("css/tech.css"), html = ler("index.html");
const H = 3600000;

test("4) letra Maior: o número do Início não quebra e Contas não passa da largura da tela", () => {
  assert.match(tech, /html\[data-letra="maior"\] \.hero\.banco \.hero-valor \.v\{font-size:clamp\(24px,9\.2vw,32px\);white-space:nowrap\}/);
  assert.match(css, /\.wrap\[data-view="contas"\] #venc\{display:grid;grid-template-columns:minmax\(0,1fr\)/);
  assert.match(css, /\.contas-filtro\{grid-template-columns:repeat\(3,minmax\(0,1fr\)\)/);
});

test("6) o mínimo por hora da jornada é o do Leitor (R$ 35 se a pessoa não mudou), não a conta das contas do mês", () => {
  assert.equal(FAIXAS_PADRAO.hora.ruim, 35);
  const a = ritmoAoVivo({ ganho: 150, gastos: 30, ms: 3 * H, liquidoDia: 200, horasDia: 8, minimoHora: 35 });
  assert.equal(a.minimo, 35); assert.equal(a.liquidoPorHora, 40); assert.equal(a.veredito, "bom");
  assert.equal(ritmoAoVivo({ ganho: 100, gastos: 0, ms: 4 * H, liquidoDia: 200, horasDia: 8, minimoHora: 35 }).veredito, "abaixo", "R$ 25/h está abaixo de 35, mesmo com a meta de 13,24/h");
  assert.equal(ritmoAoVivo({ ganho: 150, gastos: 30, ms: 3 * H, liquidoDia: 200, horasDia: 8 }).minimo, 25, "sem minimoHora, a conta antiga (outras telas e testes)");
  assert.match(app, /minimoHora: faixasDoMotorista\(regra\)\.hora\.ruim/);
  assert.match(app, /mínimo \$\{brl\(faixasDoMotorista\(regra\)\.hora\.ruim\)\}/, "a tela do carro diz o mesmo mínimo");
});

test("7) 'depois do combustível' no lugar de 'livre de combustível'; o mínimo por km é explicado em uma frase", () => {
  assert.equal(POR_HORA_LIVRE, "Por hora (depois do combustível)");
  assert.doesNotMatch(app, /livre de combustível/);
  assert.match(app, /É a sugestão do app: o que o carro custa por km mais R\$ 1,00 para você\./);   // v405: no quadro "Entender e mudar" de Que corrida eu aceito
});

test("8) Iniciar jornada: uma tela só; Abastecer, Pedágio e Mapa logo abaixo do círculo; Encerrar longe dele", () => {
  assert.doesNotMatch(app, /id="icForm"/, "a tela 'Antes de começar' separada saiu");
  assert.match(app, /passoGanhoDeAntes_\(pn\?\.odo \|\| null, undefined, \{ precisaCat, cats_, atual, pn \}\)/);
  const circ = app.indexOf('id="motCirc"'), tiles = app.indexOf('aria-label="Gastos e mapa da jornada"'), parar = app.indexOf('id="motParar" class="jn-encerra"'), lanca = app.indexOf("mot-lanca-ganho", circ);
  assert.ok(circ < tiles && tiles < lanca && lanca < parar, "círculo, depois os atalhos, depois lançar, e Encerrar por último");
  assert.match(css, /body:has\(#faixaJornada\) \.wrap\{padding-bottom:/);
  assert.match(app, /setTimeout\(some, 20000\)/);
});

test("9) Lançar o dia: o km com passageiro e o painel ficam em 'Mais opções do km' e a dica é uma frase", () => {
  assert.match(app, /<summary>Mais opções do km<\/summary>/);
  assert.match(app, /Copie o que cada app mostra\. Não conta nos desafios\./);
  assert.doesNotMatch(app, /Sem o km com passageiro, o app estima a parte rodada vazio/);
});

test("10) alvos de toque de 44 px: seletor Finanças/Motorista, perfil, saudação e faixa da jornada", () => {
  assert.match(css, /\.modo-troca button\{flex:1;min-height:44px/);
  assert.match(css, /\.modo-perfil\{flex:none;width:44px;height:44px/);
  assert.match(tech, /button\.saudacao\{[^}]*min-height:44px\}/);
});

test("11) Dividir saiu; Adiar pergunta a data (amanhã, 3 dias, 7 dias ou escolher) e existe em Atrasadas e em A pagar", () => {
  assert.doesNotMatch(app, /data-dv=/);
  assert.match(app, /function adiarConta\(chaves, titulo, depois\)/);
  assert.match(app, /\[\[1, "Amanhã"\], \[3, "Daqui a 3 dias"\], \[7, "Daqui a 7 dias"\]\]/);
  assert.match(app, /type="date" id="adData"/);
  assert.match(app, /adiarConta\(l\.itens\.map/, "Atrasadas");
  assert.match(app, /\$\("dvAmanha"\)\.onclick = \(\) => adiarConta\(/, "A pagar");
});

test("12) duas metas, dois nomes: Reserva (com uma frase do para que serve) e Caixinhas", () => {
  assert.match(app, /Reserva: uma parte de tudo que entra, para imprevistos\./);
  assert.match(app, /Caixinhas: falta guardar em/);
});

test("13) só com o salário cadastrado: nada de '100% livre' nem nota; pede para cadastrar as contas", () => {
  const base = { lancamentos: [], pagos: [], faturas: [], cartoes: [], fixos: [{ id: "r", tipo: "Receita", descricao: "Salário", categoria: "Salário", dia: 5, valor: 3900, forma: "", desde: "2026-01-01" }] };
  assert.equal(soTemEntrada(calcMes(base, "2026-11", "2026-11-14")), true);
  const comConta = { ...base, fixos: [...base.fixos, { id: "a", tipo: "Despesa", descricao: "Aluguel", categoria: "Moradia", dia: 10, valor: 1100, forma: "Pix", desde: "2026-01-01" }] };
  assert.equal(soTemEntrada(calcMes(comConta, "2026-11", "2026-11-14")), false);
  const comGasto = { ...base, lancamentos: [{ id: "g", data: "2026-11-02", descricao: "Café", tipo: "Despesa", categoria: "Alimentação", forma: "Pix", valor: 10 }] };
  assert.equal(soTemEntrada(calcMes(comGasto, "2026-11", "2026-11-14")), false);
  assert.match(app, /Cadastre suas contas para ver quanto sobra/);
});

test("14) frase de Contas sem 'Guarde' nem 'próximo pagamento', com o mês: 'Até 05/12, quando entra dinheiro, vencem R$ X em contas'", () => {
  assert.match(app, /Até \$\{ate\}, quando entra dinheiro, vencem <b class="ocultavel">/);
  assert.doesNotMatch(app, /Seu próximo pagamento é dia/);
});

test("15) mercado: 'Está certo, lançar' lança de verdade (fora do cartão) e a compra média não aparece para lista pequena", () => {
  assert.match(app, /requestSubmit\(\), 0\); return; \}/);
  assert.match(app, /t\.todos\.total === 0 && tk\.media > 0 && t\.n >= 10/);
});

test("16) gasto no cartão: o aviso depois de lançar diz que vai para a fatura e não tira do livre para gastar", () => {
  assert.match(app, /para a fatura de \$\{nomeMes\(mesDaFatura\(kc, data\)\)\}\. Não tira do livre para gastar\./);
});

test("17) Planejar: a aba de baixo acesa é Planejar; com categoria acima do limite a frase diz 'no total'", () => {
  assert.match(app, /\(S\.view === "listas" && S\.tab === "m" && !motUsa\) \? "m"/);
  assert.match(app, /vai fechar bem no total\./);
});

test("18) as duas 'Contas' têm nomes diferentes e a do Motorista diz que é só do carro", () => {
  assert.match(app, /f\("f", "Contas fixas", "fixo"/);
  assert.match(html, /data-tab="f">Contas fixas<\/button>/);
  assert.match(app, /Só as contas do carro\. As da casa ficam em Finanças\./);
});

test("19) o aviso da cor aparece uma vez, fora da demonstração, e some em 6 s", () => {
  assert.match(app, /toastAcao\("Dá para trocar a cor do app em Mais\.", "Ver", \(\) => document\.querySelector\("\[data-nav=menu\]"\)\?\.click\(\), 6000\)/);
  assert.match(app, /sessionStorage\.getItem\("cg-modo"\) !== "demo"/);
});

test("20) primeiro uso: Contas vazia pede a primeira conta (sem 'Tudo pago' duas vezes e sem Reserva de mentira); a pergunta do uso não vem marcada", () => {
  assert.match(app, /Cadastre sua primeira conta para ver aqui o que vence\./);
  assert.match(app, /const comb = !mot && !outroMes && !semNada \?/);
  assert.match(app, /faltaPagarHoje\(\) <= 0/);
  assert.doesNotMatch(app, /<button class="btn primary" type="button" data-trab="nao">/);
});

test("21) tablet: menu igual ao do celular (Início, Contas, Lançar, Planejar, Mais) e Extrato sem corte", () => {
  assert.match(css, /@media \(min-width:701px\)\{\.bnav \[data-nav="merc"\],\.bnav \[data-nav="l"\]\{display:none\}\}/);
  assert.doesNotMatch(css, /@media \(min-width:701px\)\{\.bnav \.bnav-contas\{display:none\}\}/);
  assert.match(css, /@media \(min-width:701px\) and \(max-width:1099px\)\{\s*table\.lanc th:nth-child\(3\),table\.lanc th:nth-child\(4\),table\.lanc td\.hide-sm\{display:none\}/);
});
