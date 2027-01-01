// Mercado v367: correções achadas no teste da v366. As contas puras estão em js/mercado.js; a tela só monta o texto.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  numeroEstrito, lePreco, totalAbsurdo, separaItens, avisoDeCorte, compraDoLancamento, centavos, arredonda,
  adicionaMercado, dadosVazios, registraPreco, montaBase, precoEfetivo, sugestoes, fraseDaSugestao, origemDoPreco, totaisDaLista,
} from "../js/mercado.js";
import { round2 } from "../js/calc.js";

const app = readFileSync(new URL("../js/app.js", import.meta.url), "utf8"), css = readFileSync(new URL("../css/style.css", import.meta.url), "utf8");
const brl = (v) => "R$ " + v.toFixed(2).replace(".", ",");
const A = "mercado-a", B = "mercado-b", C = "mercado-c";
const comMercados = () => { let d = dadosVazios(); for (const n of ["Mercado A", "Mercado B", "Mercado C"]) d = adicionaMercado(d, n).dados; return d; };
const reg = (d, nome, m, preco, data, un = "") => registraPreco(d, { nome, mercadoId: m, preco, data, unidade: un });
const item = (id, nome, extra = {}) => ({ id, nome, qtd: 1, preco: 0, pego: false, t: 1, ...extra });

/* ---------- 6, 10, 11, 12: preço digitado ---------- */
test("v367 item 6: preço menor que R$ 0,01 é recusado (dá 'Confira o preço'), 0,01 vale", () => {
  assert.deepEqual(lePreco("0,004"), { erro: "pequeno" });
  assert.deepEqual(lePreco("0,001"), { erro: "pequeno" });
  assert.deepEqual(lePreco("0,01"), { valor: 0.01 });
  assert.deepEqual(lePreco("0"), { erro: "invalido" });
  assert.deepEqual(lePreco("-3"), { erro: "invalido" });
  assert.deepEqual(lePreco("abc"), { erro: "invalido" });
  assert.deepEqual(lePreco("   "), { vazio: true });
});
test("v367 item 10: o centavo é arredondado do mesmo jeito em todo lugar (1,005 vira 1,01)", () => {
  assert.equal(centavos(1.005), 101); assert.equal(arredonda(1.005), 1.01); assert.equal(round2(1.005), 1.01);
  assert.deepEqual(lePreco("1,005"), { valor: 1.01 });
  for (const v of [1.005, 2.675, 1.255, 0.285, 8.345, 10.075, 3.14159, 99.995]) assert.equal(round2(v), arredonda(v), `round2 e arredonda iguais para ${v}`);
  assert.doesNotMatch(app.slice(app.indexOf("function mercado() {"), app.indexOf("/* ---------- Meu carro ou moto")), /round2\(/, "a tela do mercado não arredonda por conta própria");
});
test("v367 item 11: duas vírgulas ou dois pontos fora do lugar são recusados", () => {
  for (const ruim of ["1,2,3", "1.2.3", "10,5,5", "1,23,4", "1.234,5,6", "1,,5", ",5", "5,", "1..5"]) assert.ok(Number.isNaN(numeroEstrito(ruim)), `${ruim} devia ser recusado`);
  assert.equal(lePreco("1,2,3").erro, "invalido");
  assert.equal(numeroEstrito("1.234,56"), 1234.56); assert.equal(numeroEstrito("1,234.56"), 1234.56); assert.equal(numeroEstrito("1.234.567"), 1234567);
  assert.equal(numeroEstrito("1,234,567"), 1234567); assert.equal(numeroEstrito("12,50"), 12.5); assert.equal(numeroEstrito("12.5"), 12.5); assert.equal(numeroEstrito("1.200"), 1200);
  assert.equal(numeroEstrito("R$ 7,90"), 7.9); assert.equal(numeroEstrito("7"), 7);
});
test("v367 item 12: valor absurdo é recusado já na lista, com a mesma conta do Lançar", () => {
  assert.deepEqual(lePreco("10000000"), { erro: "grande" });
  assert.deepEqual(lePreco("9999999,99"), { valor: 9999999.99 });
  assert.equal(totalAbsurdo(9999999.99), false); assert.equal(totalAbsurdo(10000000), true); assert.equal(totalAbsurdo(9999999.99 * 99), true);
  assert.equal(lePreco("2+3", (t) => (t === "2+3" ? 5 : null)).valor, 5, "a conta do campo (12+8,50) continua valendo");
  const f = app.slice(app.indexOf("function mercado() {"), app.indexOf("/* ---------- Meu carro ou moto"));
  assert.match(f, /totalAbsurdo\(/); assert.match(f, /ALTO_DEMAIS/, "a mesma frase do Lançar");
});

/* ---------- 3 e 15: vários itens ---------- */
test("v367 itens 3 e 15: vírgula, ponto e vírgula, quebra de linha e ' e ' separam; nada some sem aviso", () => {
  assert.deepEqual(separaItens("arroz, feijão e leite; ovos\nsal").nomes, ["arroz", "feijão", "leite", "ovos", "sal"]);
  assert.deepEqual(separaItens("arroz e feijão").nomes, ["arroz", "feijão"], "digitando também, como na voz");
  assert.deepEqual(separaItens("preciso de arroz, comprar o feijão").nomes, ["arroz", "feijão"]);
  assert.deepEqual(separaItens("Arroz, arroz, ARROZ").nomes, ["Arroz"]); assert.equal(separaItens("Arroz, arroz").repetidos, 1);
  assert.deepEqual(separaItens("  ,; ,\n").nomes, []);
  const lista = Array.from({ length: 30 }, (_, i) => `item numero ${i + 1}`).join(", ");   // ~ 400 letras: antes o campo cortava em 40
  assert.equal(separaItens(lista).nomes.length, 30);
  const longo = separaItens("x".repeat(60) + ", pão");
  assert.equal(longo.nomes[0].length, 40); assert.equal(longo.cortados, 1);
  assert.match(avisoDeCorte({ cortados: 1 }), /1 nome tinha mais de 40 letras e foi cortado/);
  assert.match(avisoDeCorte({ cortados: 2, excedentes: 3 }), /2 nomes tinham.*3 itens ficaram de fora/);
  assert.equal(avisoDeCorte({}), "");
  assert.match(app, /id="mlNome" rows="1" maxlength="6000"/, "o campo aceita uma lista inteira");
});

/* ---------- 4: de onde vem o gasto ---------- */
test("v367 item 4: o gasto vem da compra pela origem, não pelo texto; receita lançada por cima não esvazia a lista", () => {
  const fin = { total: 50, linhas: [] };
  assert.equal(compraDoLancamento(fin, { tipo: "Despesa", descricao: "Outro nome", valor: 10 }), fin, "nome e valor mudados continuam sendo a compra");
  assert.equal(compraDoLancamento(fin, { descricao: "x", valor: 1 }), fin);
  assert.equal(compraDoLancamento(fin, { tipo: "Receita", valor: 50 }), null);
  assert.equal(compraDoLancamento(null, { tipo: "Despesa" }), null);
  assert.doesNotMatch(app, /\^compra no mercado/i, "não se liga mais pelo texto da descrição");
  assert.match(app, /compraDoLancamento\(S\.listaFinalizando, lancado\)/);
});
test("v367 item 4: sair do Lançar sem lançar solta a origem da compra", () => {
  const i = app.indexOf("function fecharLancar("), f = app.slice(i, app.indexOf("\n}\n", i));
  assert.match(f, /S\.listaFinalizando = null/);
});

/* ---------- 8: sugestão e item com o mesmo preço ---------- */
test("v367 item 8: a sugestão mostra o mesmo preço que o item terá, e diz de onde vem", () => {
  let d = comMercados();
  d = reg(d, "carne", A, 40, "2026-11-01"); d = reg(d, "carne", B, 36, "2026-11-05"); d = reg(d, "carne", A, 42, "2026-11-08");
  const base = montaBase(d);
  for (const [mercado, valor, fonte] of [[A, 42, "ultimo"], [B, 36, "ultimo"], [C, 42, "estimado"]]) {
    const sg = sugestoes(base, "carne", 5, mercado)[0], pe = precoEfetivo({ id: "1", nome: sg.nome, qtd: 1, un: sg.stats.unidade }, mercado, base);
    assert.deepEqual([sg.entra.valor, sg.entra.fonte], [valor, fonte], `sugestão em ${mercado}`);
    assert.deepEqual([pe.valor, pe.fonte], [sg.entra.valor, sg.entra.fonte], "o item tem o mesmo preço da sugestão");
  }
  const noC = sugestoes(base, "carne", 5, C)[0];
  assert.match(fraseDaSugestao(noC.stats, base, brl, noC.entra), /^entra com R\$ 42,00 \(estimado, último preço no Mercado A\) · média R\$ 39,33 · faixa R\$ 36,00 a R\$ 42,00$/);
  const noB = sugestoes(base, "carne", 5, B)[0];
  assert.match(fraseDaSugestao(noB.stats, base, brl, noB.entra), /^entra com R\$ 36,00 \(último pago no Mercado B\)/);
  assert.equal(origemDoPreco({ valor: 0, fonte: "nenhum" }, base), "");
  assert.equal(fraseDaSugestao(noB.stats, base, brl), "pagou R$ 42,00 no Mercado A (último) · média R$ 39,33 · faixa R$ 36,00 a R$ 42,00", "sem 'entra' a frase antiga continua igual");
  assert.match(app, /MC\.sugestoes\(base, q, 8, atual\)/); assert.match(app, /MC\.fraseDaSugestao\(x\.stats, base, brl, x\.entra\)/);
});
test("v367 item 8: preço de mercado sem marca só serve quando não há nenhum outro", () => {
  let d = comMercados();
  d = registraPreco(d, { nome: "sal", mercadoId: "", preco: 9, data: "2026-11-09" }); d = reg(d, "sal", A, 3, "2026-11-01");
  assert.equal(precoEfetivo(item("1", "sal"), B, montaBase(d)).valor, 3, "o do mercado marcado ganha, mesmo mais velho");
  const so = registraPreco(comMercados(), { nome: "sal", mercadoId: "", preco: 9, data: "2026-11-09" });
  assert.equal(precoEfetivo(item("1", "sal"), B, montaBase(so)).valor, 9);
});

/* ---------- 9: estimativa da barra ---------- */
test("v367 item 9: a barra de Montar não mostra a compra média do mês como preço dos itens", () => {
  const f = app.slice(app.indexOf("function mercado() {"), app.indexOf("/* ---------- Meu carro ou moto"));
  assert.match(f, /Faltam \$\{cnt\.faltam\}/);   // v383: o rodapé mostra quantos faltam e o total do carrinho (sem "sem preço ainda")
  assert.doesNotMatch(f, /const est = [^;]*pelaMedia/, "a barra de baixo não usa mais a compra média");
  const t = totaisDaLista([item("1", "arroz")], A, montaBase(comMercados()));
  assert.equal(t.todos.total, 0); assert.equal(t.todos.semPreco, 1);
});

/* ---------- 1, 5, 7, 13, 14: telas (a trava de código; o toque de verdade está em scripts/telas.mjs) ---------- */
test("v367 item 1: com letra grande ou maior a tela cheia não passa da altura do celular", () => {
  assert.match(css, /html\[data-letra="maior"\] dialog[^{]*\{height:calc\(100dvh \/ 1\.25\)/);
  assert.match(css, /html\[data-letra="grande"\] dialog[^{]*\{height:calc\(100dvh \/ 1\.12\)/);
});
test("v367 item 5: no carrinho a quantidade, a medida e o preço seguem editáveis", () => {
  assert.doesNotMatch(css, /\.modo-mercado \.ml-item\.pego \.ml-ajuste/, "o ajuste não some mais no carrinho");
  assert.doesNotMatch(app, /toque na bolinha e o item volta para a lista/);
});
test("v367 item 13: o Desfazer da compra dura 10 s e outro aviso não o cobre", () => {
  assert.match(app, /toastDesfazer\(texto, async \(\) =>[\s\S]{0,400}10000/);
  assert.match(app, /toastFila/);
});
test("v367 item 14: com 12 mercados os mercados ficam numa linha que rola, com o de agora sempre à vista", () => {
  assert.match(css, /\.mk-chips\{[^}]*flex-wrap:nowrap[^}]*overflow-x:auto/);
  assert.match(app, /mkRola/);
});
