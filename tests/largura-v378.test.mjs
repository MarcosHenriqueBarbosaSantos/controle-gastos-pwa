// Rodada v378: tablet e notebook. Confere no código que o menu lateral começa nos 701 px, que o celular (até 700 px) não mudou
// e que as regras de largura estão no lugar. A medição de verdade (sem balançar para o lado) está em `SO="v378" npm run telas` e em scripts/larguras.mjs.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

const ler = (f) => fs.readFileSync(new URL(`../${f}`, import.meta.url), "utf8");
const app = ler("js/app.js"), css = ler("css/style.css"), tech = ler("css/tech.css"), html = ler("index.html");

test("O menu lateral começa nos 701 px, no JS e no CSS (antes era 901 e o tablet ficava sem navegação)", () => {
  assert.match(app, /const comMenuLateral = \(\) => matchMedia\("\(min-width:701px\)"\)\.matches/);
  assert.match(tech, /@media \(min-width:701px\)\{[^\n]*\n\s*:root\{--menu-w:208px\}\n\s*body:has\(#app:not\(\[hidden\]\)\)\{padding-left:var\(--menu-w\)\}/);
  assert.doesNotMatch(tech, /@media \(min-width:901px\)\{\n\s*body:has\(#app/);
});

test("O menu lateral é uma coluna fixa com itens de 44 px ou mais e o Lançar em destaque", () => {
  assert.match(tech, /\.bnav:not\(\[hidden\]\)\{display:flex;flex-direction:column;[^}]*position:fixed;inset:0 auto 0 0;width:var\(--menu-w\)/);
  assert.match(tech, /\.bnav button\{display:flex;align-items:center;gap:12px;width:100%;min-height:46px/);
  assert.match(tech, /\.bnav \.mais,\.bnav \.mais:hover\{order:-1;[^}]*min-height:52px/);
});

test("Celular (até 700 px): a barra de baixo e as regras do celular continuam no mesmo lugar", () => {
  assert.match(css, /@media \(max-width:700px\)\{\n\s*\.so-mobile\{display:block\}/);
  assert.match(css, /\.bnav\{display:grid;grid-template-columns:repeat\(5,1fr\);position:fixed;left:0;right:0;bottom:0/);
  assert.match(css, /@media \(max-width:700px\)\{\.bnav \[data-nav="merc"\],\.bnav \[data-nav="l"\]\{display:none\}/);
  assert.match(app, /const noCelular = \(\) => matchMedia\("\(max-width:700px\)"\)\.matches/);
});

test("Os ids do menu são os mesmos de antes (nada foi trocado de lugar)", () => {
  const barra = html.slice(html.indexOf('<nav class="bnav"'), html.indexOf("</nav>", html.indexOf('<nav class="bnav"')));
  const ids = [...barra.matchAll(/data-nav="([^"]+)"/g)].map((m) => m[1]);
  assert.deepEqual(ids, ["inicio", "contas", "mais", "m", "merc", "l", "menu"]);
});

test("Notebook (1024 px ou mais): conteúdo de até 1100 px, o Início em duas colunas e as caixinhas em três", () => {
  assert.match(css, /@media \(min-width:1024px\)\{[^@]*\.wrap\{max-width:1100px\}/);
  assert.match(css, /\.caixas-grid\{grid-template-columns:repeat\(3,minmax\(0,1fr\)\)\}/);
  assert.match(tech, /@media \(min-width:1024px\)\{\n[^@]*\.wrap\[data-view="inicio"\]\{grid-template-columns:minmax\(0,1\.5fr\) minmax\(0,1fr\)/);
  assert.match(tech, /\.wrap\[data-view="mais"\] \.v-mais\{grid-template-columns:repeat\(2,minmax\(0,1fr\)\)\}/);
  assert.match(tech, /:root\{--menu-w:236px\}/);
});

test("Nada empurra a página para o lado: os filtros do extrato cabem na linha e os chips rolam dentro dela", () => {
  assert.match(css, /\.filtros>\*\{min-width:0\} \.filtros \.lf-tudo\{grid-column:1\/-1\}/);
  assert.match(css, /\.filtros\{grid-template-columns:minmax\(0,1fr\)\}/);
  assert.match(css, /\.chips-rap\{max-width:100%\}/);
});

test("Jornada deitada (1024 px ou mais): relógio à esquerda e o resto à direita; em pé, uma coluna só", () => {
  assert.match(tech, /@media \(min-width:900px\) and \(orientation:landscape\),\(orientation:landscape\) and \(min-width:700px\)\{/);
  assert.match(tech, /#pane-mot>#motRoot\.mot-comecar>\.mot-dia,#pane-mot>#motRoot\.mot-jornada>\.pn-relogio,/);
  assert.match(tech, /\.mot-cron\{font-size:clamp\(32px,3\.4vw,44px\)\}/);
});

test("Versão 378 em todos os lugares", () => {
  assert.match(ler("js/config.js"), /APP_VERSAO = "378"/);
  assert.match(ler("sw.js"), /const VERSAO = "meus-gastos-v378"/);
  assert.match(html, /var VERSAO = "378"/);
  assert.match(ler("js/novidades.js"), /versao: "378"/);
});
