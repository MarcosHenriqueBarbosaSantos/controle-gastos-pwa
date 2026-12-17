// Mercado v366: trava no código (a tela só monta; a conta está em js/mercado.js e em mercado-preco.test.mjs).
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const app = readFileSync(new URL("../js/app.js", import.meta.url), "utf8"), sw = readFileSync(new URL("../sw.js", import.meta.url), "utf8");
const css = readFileSync(new URL("../css/style.css", import.meta.url), "utf8");

test("o módulo novo está no cache offline e a tela usa a conta dele", () => {
  assert.match(sw, /"js\/mercado\.js"/);
  assert.match(app, /import \* as MC from "\.\/mercado\.js"/);
  assert.match(app, /MC\.totaisDaLista\(l\.itens, atual, base\)/, "a lista usa os totais do módulo");
  assert.match(app, /MC\.totaisDaLista\(l\.itens, dadosMerc\(\)\.atual, baseMerc\(\)\)\.todos\.total/, "o Início usa a mesma conta da lista");
});
test("os preços por mercado ficam nas preferências (nada de tabela nova) e não há SQL", () => {
  assert.match(app, /S\.prefs\.mercadoPrecos/);
  assert.doesNotMatch(readFileSync(new URL("../js/mercado.js", import.meta.url), "utf8"), /supabase|fetch\(|from\(/i, "o módulo é puro: sem rede nem banco");
});
test("o gasto da compra: um lançamento só, com o Desfazer que leva a lista e os preços de volta", () => {
  assert.match(app, /const fim = concluiLista\(row\)/);
  assert.match(app, /aposLancar\(flash\.textContent, envio\.then\(\(ok\) => \(ok \? idGuardado : ""\)\), manter, fim\?\.desfaz\)/);
  assert.match(app, /aoDesfazer\?\.\(\)/);
  assert.match(app, /compraDoLancamento\(S\.listaFinalizando, lancado\)/, "v367: o gasto vem da compra pela origem, não pelo texto da descrição");
});
test("a bolinha continua esperando o dedo soltar e o Desfazer da última ação fica dentro da barra, não solto na tela", () => {
  assert.match(app, /document\.addEventListener\("pointerup", solta, true\)/);
  assert.match(app, /id="mlUndo"/);
  assert.match(css, /\.mk-undo\{flex:0 0 100%/);
});
test("o app não usa mais a lista nativa de sugestões (datalist) no mercado", () => {
  const i = app.indexOf("function mercado() {"), f = app.slice(i, app.indexOf("/* ---------- Meu carro ou moto"));
  assert.doesNotMatch(f, /datalist/);
  assert.match(f, /id="mlAuto"/);
});
test("nenhuma fonte externa é usada nesta fase", () => {
  const f = app.slice(app.indexOf("function mercado() {"), app.indexOf("/* ---------- Meu carro ou moto"));
  assert.doesNotMatch(f, /fonte: "externa"|fonte:"externa"/);
});
