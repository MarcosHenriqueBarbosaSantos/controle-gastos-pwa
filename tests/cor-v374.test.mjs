// v374: Cor do app. Três temas (Claro marinho, Azul-noite, Preto e azul), Automático por horário, cores só por variáveis e contraste AA medido por conta.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";

const le = (p) => readFileSync(new URL("../" + p, import.meta.url), "utf8");
const ctx = {}; vm.runInNewContext(le("js/tema-cedo.js"), ctx);   // arquivo comum (não é módulo): roda numa caixa, sem navegador
const cor = ctx.cgCor;
const style = le("css/style.css"), tech = le("css/tech.css");
const MARCA = '/* o tema "claro" também aceita';
const blocoDeCores = style.slice(0, style.indexOf(MARCA));

/* ---------- a escolha e o Automático ---------- */
test("Automático: claro de 06:00 às 18:00, azul-noite no resto; as escolhas fixas não dependem da hora", () => {
  assert.equal(cor.HORA_CLARO, 6); assert.equal(cor.HORA_NOITE, 18);
  for (const h of [6, 9, 12, 17]) assert.equal(cor.resolve("auto", h, [6, 18]), "claro", "hora " + h);
  for (const h of [18, 21, 23, 0, 3, 5]) assert.equal(cor.resolve("auto", h, [6, 18]), "noite", "hora " + h);
  for (const h of [0, 12, 23]) { assert.equal(cor.resolve("claro", h), "claro"); assert.equal(cor.resolve("noite", h), "noite"); assert.equal(cor.resolve("preto", h), "preto"); }
  assert.equal(cor.resolve("qualquer-coisa", 12), "claro", "valor estranho cai no Claro marinho");
});
test("Automático com horas escolhidas (inclusive virando a meia-noite)", () => {
  assert.equal(cor.resolve("auto", 7, [8, 20]), "noite"); assert.equal(cor.resolve("auto", 8, [8, 20]), "claro"); assert.equal(cor.resolve("auto", 20, [8, 20]), "noite");
  assert.equal(cor.resolve("auto", 23, [20, 6]), "claro", "claro das 20h às 6h"); assert.equal(cor.resolve("auto", 12, [20, 6]), "noite");
});
function comArmazenamento(dados, fn) {
  ctx.localStorage = { getItem: (k) => (k in dados ? dados[k] : null), setItem: (k, v) => { dados[k] = String(v); }, removeItem: (k) => { delete dados[k]; } };
  try { return fn(); } finally { delete ctx.localStorage; }
}
test("quem nunca escolheu abre no Claro marinho; o escuro antigo vira Azul-noite; a escolha nova vale", () => {
  assert.equal(comArmazenamento({}, () => cor.escolhaSalva()), "claro");
  assert.equal(comArmazenamento({ "cg-tema": "escuro" }, () => cor.escolhaSalva()), "noite");
  assert.equal(comArmazenamento({ "cg-tema": "claro" }, () => cor.escolhaSalva()), "claro");
  assert.equal(comArmazenamento({ "cg-tema": "escuro", "cg-cor": "preto" }, () => cor.escolhaSalva()), "preto", "a escolha nova ganha do tema antigo");
  assert.equal(comArmazenamento({ "cg-cor": "auto" }, () => cor.escolhaSalva()), "auto");
  assert.equal(comArmazenamento({ "cg-cor": "lixo" }, () => cor.escolhaSalva()), "claro");
});
test("horas do Automático: guardadas, lidas e recusadas quando iguais ou estranhas", () => {
  const d = {};
  comArmazenamento(d, () => {
    assert.deepEqual([...cor.horas()], [6, 18]);
    assert.equal(cor.salvaHoras(7, 19), true); assert.deepEqual([...cor.horas()], [7, 19]);
    assert.equal(cor.salvaHoras(8, 8), false); assert.deepEqual([...cor.horas()], [7, 19], "duas horas iguais não valem");
    d["cg-cor-horas"] = "30-99"; assert.deepEqual([...cor.horas()], [6, 18], "hora fora do relógio volta ao padrão");
  });
});

/* ---------- as cores: só por variável ---------- */
test("não sobra código de cor (#...) fora do começo do style.css; o ciano antigo #3dd5f3 saiu de tudo", () => {
  assert.ok(style.includes(MARCA), "o marcador do fim do bloco de cores sumiu");
  assert.equal((tech.match(/#[0-9a-fA-F]{3,8}\b(?![\w-])/g) || []).filter((h) => !/^#[a-z]/i.test(h) || /^#[0-9a-f]{3,8}$/i.test(h)).length, 0, "css/tech.css tem cor solta");
  const resto = style.slice(style.indexOf(MARCA)).replace(/#[A-Za-z_][\w-]*/g, (m) => (/^#[0-9a-fA-F]{3,8}$/.test(m) ? m : ""));
  assert.equal((resto.match(/#[0-9a-fA-F]{3,8}\b/g) || []).length, 0, "css/style.css tem cor solta fora do começo");
  for (const [nome, t] of [["style.css", style], ["tech.css", tech], ["site/tech.css", le("site/tech.css")], ["site/index.html", le("site/index.html")], ["manifest", le("manifest.webmanifest")], ["index.html", le("index.html")]])
    assert.ok(!/3dd5f3|61,\s*213,\s*243/i.test(t), nome + " ainda tem o ciano antigo");
  assert.ok(!/(5b4bd1|a99cf5|8b6cf0)/i.test(style + tech), "sobrou o roxo do tema claro");
});

/* ---------- leitura dos temas e contraste AA por conta ---------- */
const bloco = (seletor) => { const i = style.indexOf(seletor + "{"); assert.ok(i >= 0, "faltou o bloco " + seletor); return style.slice(i, style.indexOf("\n}", i)); };
const tokens = (txt) => Object.fromEntries([...txt.matchAll(/--([a-z0-9-]+):\s*([^;]+);/g)].map((m) => [m[1], m[2].trim()]));
const base = tokens(bloco(":root")), TEMAS = { claro: base, noite: { ...base, ...tokens(bloco(':root[data-tema="noite"]')) }, preto: { ...base, ...tokens(bloco(':root[data-tema="preto"]')) } };
const rgb = (h) => { h = h.replace("#", ""); if (h.length === 3) h = [...h].map((x) => x + x).join(""); return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16)); };
const lum = ([r, g, b]) => { const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
const razao = (a, b) => { const x = lum(rgb(a)), y = lum(rgb(b)); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
const primeiraCor = (v) => (v.match(/#[0-9a-fA-F]{3,6}\b/) || [null])[0];

test("os três temas definem as mesmas cores e os valores combinados com o dono", () => {
  const precisa = ["bg", "surface", "surface-2", "sunk", "border", "ink", "ink-2", "muted", "destaque", "on-destaque", "good", "bad", "warn", "hero", "hero-ink", "btn", "on-btn", "nav"];
  for (const [t, v] of Object.entries(TEMAS)) for (const k of precisa) assert.ok(v[k], `${t} sem --${k}`);
  assert.equal(TEMAS.claro.bg, "#f2f5fa"); assert.equal(TEMAS.claro.ink, "#0f2742"); assert.equal(TEMAS.claro.hero, "#12305a"); assert.equal(TEMAS.claro.surface, "#fff");
  assert.deepEqual([TEMAS.noite.bg, TEMAS.noite.surface, TEMAS.noite.border, TEMAS.noite.destaque, TEMAS.noite["on-destaque"], TEMAS.noite.good, TEMAS.noite.bad, TEMAS.noite.nav], ["#0a1424", "#111f36", "#1d3050", "#4d8dff", "#06142b", "#4ad08a", "#ff7a7a", "#0d1a2e"]);
  assert.match(TEMAS.noite.hero, /#17335f.*#10244a/);
  assert.deepEqual([TEMAS.preto.bg, TEMAS.preto.surface, TEMAS.preto.border, TEMAS.preto.destaque, TEMAS.preto["on-destaque"], TEMAS.preto.good, TEMAS.preto.bad], ["#05070a", "#0d1117", "#1c232d", "#7ab8ff", "#04111f", "#4ad08a", "#ff7a7a"]);
  assert.equal(TEMAS.preto.hero, "#0d1117"); assert.match(TEMAS.preto["hero-borda"], /122,184,255/);
  for (const t of ["noite", "preto"]) assert.ok(!/3dd5f3|22d3ee/i.test(JSON.stringify(TEMAS[t])), "ciano no " + t);
});
test("contraste AA (4,5:1 para texto) em cada par de cor dos três temas", () => {
  for (const [t, v] of Object.entries(TEMAS)) {
    const pares = [["ink", "bg"], ["ink", "surface"], ["ink", "surface-2"], ["ink-2", "surface"], ["ink-2", "bg"], ["muted", "surface"], ["muted", "bg"], ["muted", "surface-2"],
      ["destaque", "surface"], ["destaque", "bg"], ["on-destaque", "destaque"], ["on-btn", "btn"], ["hero-ink", "hero"], ["good", "surface"], ["good", "bg"], ["bad", "surface"], ["bad", "bg"], ["warn", "surface"], ["warn", "bg"], ["ink", "nav"], ["muted", "nav"]];
    for (const [f, b] of pares) {
      const cf = primeiraCor(v[f]), cb = primeiraCor(v[b]); assert.ok(cf && cb, `${t}: --${f} ou --${b} sem cor`);
      const r = razao(cf, cb); assert.ok(r >= 4.5, `${t}: --${f} sobre --${b} dá só ${r.toFixed(2)}:1`);
    }
    // o texto do tema fica legível sobre o fundo do bom/ruim/aviso suave (só nos claros, onde o fundo suave é uma cor cheia)
    if (t === "claro") for (const k of ["good", "bad", "warn"]) assert.ok(razao(v[k], v[k + "-soft"]) >= 4.5, `claro: --${k} sobre o fundo suave`);
  }
});
test("verde e vermelho só para bom e ruim: o destaque dos três temas é azul (nenhum verde ou vermelho)", () => {
  for (const [t, v] of Object.entries(TEMAS)) { const [r, g, b] = rgb(v.destaque); assert.ok(b > r && b >= g, `${t}: destaque não é azul`); }
});

/* ---------- onde a escolha aparece ---------- */
test("Mais começa com o atalho Cor do app; Ajustes tem a lista e as horas; a versão subiu", () => {
  const app = le("js/app.js");
  assert.match(app, /\$\{htmlCorDoApp\(\)\}\s*\n\s*<div class="rcx mais-filtro">/, "o atalho tem de vir antes de todo o resto do Mais");
  for (const t of ["Automático", "Claro marinho", "Azul-noite", "Preto e azul"]) assert.ok(app.includes(t) || le("js/tema-cedo.js").includes(t), "falta o nome " + t);
  assert.match(app, /id="ajHoraClaro"/); assert.match(app, /id="ajHoraNoite"/);
  const v = le("js/config.js").match(/APP_VERSAO = "(\d+)"/)[1];
  assert.ok(Number(v) >= 374); assert.match(le("sw.js"), new RegExp("meus-gastos-v" + v)); assert.match(le("js/novidades.js"), /versao: "374"/);   // a versão só sobe (v375: logo)
});
test("o tema é escolhido antes de a tela aparecer, e o arquivo está no cache offline", () => {
  const html = le("index.html");
  assert.ok(html.indexOf("js/tema-cedo.js") > 0 && html.indexOf("js/tema-cedo.js") < html.indexOf("js/app.js"), "tema-cedo.js tem de rodar antes do app");
  assert.match(html, /name="theme-color" content="#12305a"/); assert.match(le("sw.js"), /"js\/tema-cedo\.js"/);
});
test("o site usa as mesmas cores do Claro marinho do app (v380), e o manifest e a barra acompanham", () => {
  const s = le("site/index.html"), c = TEMAS.claro;
  for (const k of ["bg", "surface", "sunk", "border", "ink", "destaque", "good", "bad", "warn"]) assert.ok(s.toLowerCase().includes(c[k].toLowerCase()), "site sem " + c[k]);
  assert.ok(!/#0a1424/i.test(s) && !/#4d8dff/i.test(s), "o site ainda tem o Azul-noite");
  assert.ok(!/#[0-9a-f]{3,8}\b/i.test(le("site/tech.css")), "tech.css não pode ter código de cor solto");
  const man = JSON.parse(le("manifest.webmanifest")); assert.equal(man.theme_color, "#12305a"); assert.equal(man.background_color, "#f2f5fa");
  for (const p of ["site/index.html", "site/termos.html", "site/privacidade.html"]) assert.match(le(p), /name="theme-color" content="#12305a"/);
});
