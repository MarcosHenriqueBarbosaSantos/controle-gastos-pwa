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
test("Mais: nove botões à vista e nada se perde (o que não está neles está em Ver tudo)", () => {
  assert.match(app, /<details class="mais-tudo" id="maisTudo"/);
  const m = app.slice(app.indexOf("function essenciaisDoMais"), app.indexOf("function atalhosDoMais"));
  assert.match(m, /"l", "f", "c", "cal", "escanear", "mercado", "receitas", "treino", "vitorias"/);
  assert.match(app, /Object\.keys\(contasL\)\.filter\(\(id\) => !ess\.includes\(id\)\)/);
  assert.match(app, /g\.ids\.filter\(\(id\) => !ess\.includes\(id\)/);
});
test("Início: quanto dá para gastar hoje mora no cartão azul", () => {
  assert.match(app, /\$\{atualM \? htmlHojeNoHero\(c\) : ""\}/);
});
test("Jornada rodando: lançar o ganho e encerrar ficam presos acima da barra de baixo", () => {
  assert.match(app, /class="jn-fixos"[\s\S]{0,400}id="motParar"/);
  assert.match(le("css/tech.css"), /\.jn-fixos\{position:sticky/);
});
