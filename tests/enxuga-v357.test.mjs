// Rodada v357: barra de baixo igual nos dois modos e seis telas com um destaque cada. Confere no código que nada ficou sem caminho.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

const ler = (f) => fs.readFileSync(new URL(`../${f}`, import.meta.url), "utf8");
const app = ler("js/app.js"), html = ler("index.html"), css = ler("css/style.css"), tech = ler("css/tech.css"), novidades = ler("js/novidades.js");
const barra = html.slice(html.indexOf('<nav class="bnav"'), html.indexOf("</nav>", html.indexOf('<nav class="bnav"')));
const ids = [...barra.matchAll(/data-nav="([^"]+)"/g)].map((m) => m[1]);

test("Barra de baixo: Início, Contas, Lançar, Jornada/Planejar e Mais; Mercado e Extrato seguem no HTML para o app clicar", () => {
  for (const id of ["inicio", "contas", "mais", "m", "menu", "merc", "l"]) assert.ok(ids.includes(id), `faltou data-nav="${id}"`);
  assert.deepEqual(ids.slice(0, 3), ["inicio", "contas", "mais"]);
  assert.match(css, /@media \(max-width:900px\)\{\.bnav \[data-nav="merc"\],\.bnav \[data-nav="l"\]\{display:none\}/, "Mercado e Extrato precisam sair da barra do celular");
  assert.ok(!/body\.modo-mot \.bnav \[data-nav="merc"\]/.test(css), "a barra ainda muda no modo motorista");
});

test("Contas da barra abre as contas do mês; Extrato e Mercado moram no Mais", () => {
  assert.match(app, /if \(n === "contas"\) return abrirContas\(\)/);
  assert.match(app, /linha\("l", "lista", "Extrato"\)/);
  assert.match(app, /id: "mercado"|"mercado"/);
});

test("Conquistas: selos com anel de progresso e nível num anel; a explicação fica para o leitor de tela", () => {
  assert.match(app, /function seloDeConquista\(c\)/);
  assert.match(app, /class="selos"/);
  assert.match(app, /class="nivel-anel"/);
  assert.match(app, /Como ganho pontos/);
  assert.match(tech, /\.selo-ico\{[^}]*conic-gradient/);
});

test("Carro: km do painel grande, peças em contagem colorida, ficha numa linha só e linhas com ícone", () => {
  const carro = app.slice(app.indexOf("function paneCarro(host)"), app.indexOf("/** Ficha do carro"));
  assert.match(carro, /class="sc-pill/);
  assert.ok(!/class="car-ficha"|class="car-comb"/.test(carro), "a ficha com combustível voltou para a tela");
  assert.match(carro, /linhaMot\('id="mabFicha"'/);
  assert.ok(!/Anote o km do painel para o app acompanhar as peças/.test(carro), "o texto repetido voltou");
});

test("Mapa: 3 filtros à vista (o resto em Mais), sem o aviso de exemplo, detalhes atrás de um toque", () => {
  const mapa = app.slice(app.indexOf("function paneMapa(host)"), app.indexOf("carregaMapa().then"));
  assert.match(mapa, /id="mapaMaisF"/);
  assert.ok(!/Exemplo\. Com o app Android/.test(mapa));
  assert.match(mapa, /<details class="mapa-det"><summary>Ver mais detalhes/);
  assert.match(mapa, /Avisos dos motoristas e eventos/);
  assert.match(mapa, /id="mapaDemanda"/, "o lugar dos avisos precisa continuar existindo");
});

test("Planejar: número grande com o mesmo valor do texto para leitor de tela; Extrato: Saiu em destaque com ícones", () => {
  assert.match(app, /class="sobra-valor ocultavel/);
  assert.match(app, /Restam \$\{brl\(s\.resta\)\} para viver \$\{mes\}/);
  const f = app.slice(app.indexOf("function fraseDoExtrato(c)"), app.indexOf('/** "Falta pagar" do mês de hoje'));
  assert.match(f, /data-falta-pagar/);
  assert.match(f, /<svg class="ic"/);
  assert.match(tech, /\.ext-num\.saiu b\{font-size:24px/);
});

test("Cores novas só ciano, verde e vermelho (sem âmbar nos blocos da v357)", () => {
  const bloco = tech.slice(tech.indexOf("v357: telas enxutas"));
  assert.ok(!/#e0a100|#ffc56b|var\(--warn\)/.test(bloco), "apareceu âmbar no bloco novo");
});

test("v357: versão, cache e novidades andam juntas", () => {
  assert.match(ler("js/config.js"), /APP_VERSAO = "357"/);
  assert.match(ler("sw.js"), /meus-gastos-v357/);
  assert.match(novidades, /^[\s\S]*?\{ versao: "357"/);
});
