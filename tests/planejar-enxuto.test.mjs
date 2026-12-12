// Planejar e Análise do mês (rodada v351): sem cartões que repetem o Início, e nada perdido.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

const app = fs.readFileSync(new URL("../js/app.js", import.meta.url), "utf8");
const css = fs.readFileSync(new URL("../css/style.css", import.meta.url), "utf8");
const sobra = app.slice(app.indexOf("function htmlSobra(c)"), app.indexOf('$("dlg").addEventListener("click"'));

test("Planejar: o número e a barra ficam; o aviso de ritmo, o Cabe por dia e a lista de datas saíram", () => {
  assert.match(sobra, /Restam \$\{brl\(s\.resta\)\} para viver \$\{mes\}/);
  assert.match(sobra, /class="sobra-barra"/);
  assert.ok(!/Mais rápido que o ideal|Cabe por dia|Como a sobra foi mudando/.test(sobra), "o Planejar ainda repete o aviso, o Cabe por dia ou a lista");
});

test("Planejar: o 'Defina o limite do mês' do topo saiu (o limite está no fim da tela)", () => {
  assert.ok(!/<b>Defina o limite do mês<\/b>/.test(app));
  assert.match(app, /<b>Limite de gasto do mês<\/b>/);
});

test("A lista 'Como a sobra foi mudando' continua alcançável: dentro de O mês dia a dia", () => {
  const rota = app.slice(app.indexOf("function rotaTela()"), app.indexOf("function fraseContasMot"));
  assert.match(rota, /htmlSobraMudando\(/);
  assert.match(app, /function htmlSobraMudando\(c\)/);
  assert.match(app, /\.rota-sobra \[data-ref\]/, "tocar num gasto da lista precisa abrir a edição");
});

test("Análise do mês: sobra, caixinhas, contas fixas, faturas, dia a dia e limite saíram da tela (moram em Planejar, Contas e Cartões)", () => {
  assert.match(css, /data-view="analise"\] #grafSobraSec[^{]*#kpis[^{]*#insight[^{]*#teto[^{]*#metas\{display:none!important\}/);
});
