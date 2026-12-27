// v376: o que as telas ligam (conferido no código; o caminho na tela fica em scripts/telas.mjs).
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

const app = fs.readFileSync(new URL("../js/app.js", import.meta.url), "utf8");
const css = fs.readFileSync(new URL("../css/style.css", import.meta.url), "utf8");

test("Início das Finanças: Para pagar e Extrato entram depois do cartão de saldo, só no lado Finanças", () => {
  assert.match(app, /\$\{dMot \? "" : noCelular\(\) \? `\$\{htmlParaPagarIni\(\)\}\$\{htmlExtratoIni\(c\)\}`/);
  assert.match(app, /Resumo\|Falta pagar|htmlFaltaPagar\("pp-falta"\)/);
  assert.ok(!/class="ci-contas \$\{l\?\.tom/.test(app), "o cartão 'Contas do mês' do Início saiu");
});
test("Atrasadas: o aviso abre direto a tela com todas, sem 'Ver todas' e com uma frase só em cima", () => {
  assert.match(app, /\$\("heroAtras"\)\.onclick = \(\) => atrasadasTela\(\);/);
  assert.ok(!/atrVerTodas/.test(app));
  assert.match(app, /class="atras-total"/);
});
test("Contas: 'Já paguei' em cada linha, frase Guarde/Faça e sem texto de apoio", () => {
  assert.match(app, /class="btn primary cta-pagar" data-cp=/);
  assert.match(app, /vencem <b class="ocultavel">/);   // v381: era "Guarde R$ X até o dia Y"
  assert.match(app, /Faça <b class="ocultavel">/);
  assert.match(app, /quando entra dinheiro, vencem/);
});
test("Reserva: sugestão ao lançar entrada, barra no Início, percentual editável e frase ao retirar", () => {
  assert.match(app, /Separe <b>\$\{brl\(reservaDaEntrada\(v, S\.prefs\.reservaPct\)\)\}<\/b> de reserva/);
  assert.match(app, /Guardado do que entrou: <b class="ocultavel">/);
  assert.match(app, /Tente usar outra parte antes: a reserva é para emergência\./);
  assert.match(app, /S\.prefs\.reservaPct = pctReserva\(v\)/);
  assert.match(app, /sugestaoDeSubirReserva\(S\.data, hj, r\.pct\)/);
});
test("Motorista: só contas do carro; Finanças não mostra a jornada (só a linha de ganho não lançado)", () => {
  assert.match(app, /const eDoCarroApp = /);
  assert.match(app, /proximosVencimentos\(S\.data, hoje\(\), 30\)\.filter\(eDoCarroApp\)/);
  assert.match(app, /\$\("resumo"\)\.innerHTML = `\$\{dMot && S\.prefs\.motorista\?\.ativo\?\.ini/);
  assert.match(app, /atualM && !dMot \? htmlHoje\(c\) : ""/);
  assert.match(app, /const h = emMot\(\) \? "" : htmlCartoesIni\(\)/);
  assert.match(app, /id="eCarro"/); assert.match(app, /id="xCarro"/);
  assert.ok(!/<span>\$\{esc\(sub\)\}<\/span><\/span><span class="ir">/.test(app), "a faixa de ganho não lançado é de uma linha");
});
test("CSS: botões e linhas com pelo menos 44px", () => {
  assert.match(css, /\.cta-pagar\{[^}]*min-height:44px/);
  assert.match(css, /\.cta-nome\{[^}]*min-height:44px/);
  assert.match(css, /\.pp-atras\{[^}]*min-height:44px/);
});
