// Topo do Início (rodada v351): o mesmo conteúdo com menos caixas. Cada coisa que saiu tem outro caminho.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

const app = fs.readFileSync(new URL("../js/app.js", import.meta.url), "utf8");
const css = fs.readFileSync(new URL("../css/style.css", import.meta.url), "utf8");
const hero = app.slice(app.indexOf("$(\"resumo\").innerHTML = `${dMot && S.prefs.motorista?.ativo?.ini"), app.indexOf("Abaixo dos Próximos vencimentos"));

test("Finanças: o número de hoje abre o Entender e mudar, que leva ao mês passo a passo", () => {
  assert.match(hero, /sinal\("ini-hoje"\)/); assert.match(hero, /sinal\("ini-mes"\)/);
  assert.ok(!/>Entenda esse número<\/button>/.test(hero), "sobrou o link sublinhado");
  assert.match(app, /nome: "Ver o mês passo a passo", fn: passosTela/);
});

test("Finanças: a frase do dia que acaba abre o mês dia a dia e a bolinha abre a Saúde do dinheiro", () => {
  assert.match(hero, /id="heroRota"/);
  assert.match(hero, /id="heroNota"[^>]*>\s*<span class="hn-rot" aria-hidden="true">Nota<\/span><span class="hn-num ocultavel">\$\{notaIni\.nota\}<\/span><\/button>/);
  assert.ok(!/>Ver o mês dia a dia<\/button>/.test(hero.replace(/vai \? "Ver o mês dia a dia"/, "")), "sobrou o link sublinhado do mês dia a dia");
  assert.ok(!/<small>Saúde do dinheiro<\/small>/.test(hero), "sobrou o cartão grande da Saúde do dinheiro");
  assert.match(css, /\.hero-nota\{[^}]*width:44px;height:44px/, "a bolinha precisa ter 44 px para o toque");
});

test("Finanças: o 'ainda livres de ...' saiu do topo (a conta está no Entenda esse número)", () => {
  assert.ok(!/ainda livres de/.test(app.replace(/falta \? `depois das contas, sobravam/, "")) || /!\(atualM && !falta && sb\.livre >= 0\)/.test(app));
  assert.match(app, /sb\.entra > 0 && !\(atualM && !falta && sb\.livre >= 0\)/);
});

test("Motorista: meta, calendário no topo e uma frase só de falta", () => {
  assert.match(hero, /id="heroFora" aria-label="Ver o mês dia a dia"/);
  assert.match(app, /class="hero-valor hero-valor-bt" data-acao="meta-dia"/, "o número da meta leva às Minhas metas");
  assert.ok(!/class="hero-ico com-num"/.test(hero), "sobrou o chip repetido da meta");
  assert.ok(!/class="hm-links"/.test(hero.slice(hero.indexOf("hero-mot"), hero.indexOf("semEnt ?"))), "sobrou a linha de links do motorista");
});

test("Início: o botão grande Lançar gasto saiu", () => {
  assert.ok(!/<span>Lançar gasto<\/span>/.test(app));
});
