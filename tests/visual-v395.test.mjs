import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const le = (p) => readFileSync(new URL("../" + p, import.meta.url), "utf8"), app = le("js/app.js");

test("a letra do app sai de sete tamanhos (--f1 a --f7): nenhum px ou rem solto", () => {
  for (const f of ["css/style.css", "css/tech.css"]) {
    const soltos = (le(f).match(/font-size:\s*[\d.]+(px|rem)/g) || []).filter((x) => !/:\s*(0|76)px/.test(x));   // 76px: a vírgula-relógio da tela cheia
    assert.deepEqual(soltos, [], f);
  }
});
test("Mais: todas as funções à vista, nenhuma recolhida e nenhuma perdida", () => {
  const m = app.slice(app.indexOf("function gruposDoMais"), app.indexOf("function renderMais")), r = app.slice(app.indexOf("function renderMais"), app.indexOf("/* ================= conta de casal"));
  assert.ok(!/<details/.test(r), "sobrou grupo recolhido no Mais");
  const f = app.slice(app.indexOf("const GRUPOS_FERR"), app.indexOf("const HUBS")), d = app.slice(app.indexOf("const DESTINOS"), app.indexOf("/** Abre uma tela ou ferramenta pelo id"));
  const ids = [...(f + d).matchAll(/\{ id: "(\w+)"/g)].map((x) => x[1]); assert.ok(ids.length > 40);
  for (const id of ids) assert.ok(m.includes(`f("${id}"`), "função fora do Mais: " + id);
  const v = app.slice(app.indexOf("function vaiPara"), app.indexOf("const destinosDaBusca"));
  for (const id of ids.filter((x) => !/^btn/.test(x))) assert.ok(new RegExp(`\\b${id}\\b`).test(v), "função que não abre: " + id);
});
test("Início: quanto dá para gastar hoje mora no cartão azul", () => {
  assert.match(app, /class="ini-hj ocultavel">\$\{brl\(Math\.abs\(diaIni\.resta\)\)\}/, "o número de hoje é o grande do cartão");
  assert.match(app, /\$\{atualM && !comDia \? htmlHojeNoHero\(c\) : ""\}/, "sem folga no mês, a frase continua no cartão");
});
test("Jornada rodando: lançar o ganho e encerrar ficam presos acima da barra de baixo", () => {
  assert.match(app, /class="jn-fixos"[\s\S]{0,400}id="motParar"/);
  assert.match(le("css/tech.css"), /\.jn-fixos\{position:sticky/);
});
