// Cabeçalho do Extrato (rodada v351): uma faixa com três números, sem título grande nem cartões repetidos.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

const app = fs.readFileSync(new URL("../js/app.js", import.meta.url), "utf8");
const css = fs.readFileSync(new URL("../css/tech.css", import.meta.url), "utf8");
const frase = app.slice(app.indexOf("function fraseDoExtrato(c)"), app.indexOf('/** "Falta pagar" do mês de hoje'));

test("Extrato: Entrou, Saiu e Falta pagar numa faixa só", () => {
  assert.match(frase, /caixa\("Entrou"/);
  assert.match(frase, /caixa\("Saiu"/);
  assert.match(frase, /caixa\("Falta pagar".*data-falta-pagar/, "o Falta pagar precisa manter o data-falta-pagar (os números batem entre telas)");
  assert.match(frase, /class="ext-faixa/);
  assert.ok(!/Contra \$\{|class="ext-nums/.test(frase), "sobrou o cartão Contra o mês passado ou a grade de cartões");
  assert.match(css, /\.ext-faixa\{/);
});

test("Extrato: o título 'Saíram ...' fica só para o leitor de tela, e o que saiu tira o que ainda falta pagar", () => {
  assert.match(frase, /<h2 class="so-leitor ocultavel">Saíram \$\{brl\(saiu\)\}/);
  assert.match(frase, /const saiu = round2\(c\.custo - faltaPagar\)/);
});

test("Extrato: os cartões Gastos do dia a dia e Total das contas só aparecem com conta de casal (precisam dos filtros Meus/Dele)", () => {
  assert.match(app, /fq\.innerHTML = !outroId \? ""/);
  assert.ok(!/class="hint nota-dia-a-dia">\$\{dd\.nota\}/.test(app));
});

test("Extrato: a dica 'Toque para editar' aparece só na primeira vez", () => {
  const f = app.slice(app.indexOf("function dicaDoExtrato()"), app.indexOf("function mostraParcDica"));
  assert.match(f, /return n \+ 1 <= 1;/);
  assert.match(f, /return n <= 1;/);
});
