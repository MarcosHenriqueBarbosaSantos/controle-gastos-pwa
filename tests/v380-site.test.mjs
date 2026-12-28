// v380: o site no tema Claro marinho, igual ao app. Confere versão, ausência de cor solta e de texto do visual antigo.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
const ler = (f) => fs.readFileSync(new URL("../" + f, import.meta.url), "utf8");

test("Versão igual em todos os lugares", () => {
  const v = ler("js/config.js").match(/APP_VERSAO = "(\d+)"/)[1];
  assert.match(ler("sw.js"), new RegExp(`const VERSAO = "meus-gastos-v${v}"`));
  assert.match(ler("index.html"), new RegExp(`var VERSAO = "${v}"`));
  assert.match(ler("js/novidades.js"), new RegExp(`versao: "${v}"`));
});

test("Site: cor de código só no :root (fora o QR code), nenhuma cor do tema antigo", () => {
  const h = ler("site/index.html"), semRoot = h.replace(/:root\{[^}]*\}/, "").replace(/<svg class="qr"[\s\S]*?<\/svg>/, "");
  assert.deepEqual(semRoot.match(/#[0-9a-fA-F]{3,8}\b/g)?.filter((x) => x !== "#12305a") ?? [], [], "hex solto no site");
  assert.ok(!/rgba?\(/.test(h), "rgba solto no site");
  assert.ok(!/ciano|cyan|preto e ciano/i.test(h), "texto do visual antigo no site");
  assert.ok(!/href="tech.css"/.test(h) || !/#[0-9a-f]{3,8}\b/i.test(ler("site/tech.css")));
});

test("Site: a barra de baixo explicada é a do app (Início, Contas, Lançar, Planejar, Mais)", () => {
  const h = ler("site/index.html"), bloco = h.slice(h.indexOf('class="barra-app sobe cinco"'), h.indexOf('class="barra-app tres'));
  for (const n of ["Início", "Contas", "Lançar", "Planejar", "Mais"]) assert.ok(bloco.includes(`<b>${n}</b>`), "falta " + n);
});

test("Site: não cita o que não existe (mapa de demanda ao vivo) e leva à página de eventos", () => {
  assert.match(ler("site/index.html"), /href="\.\.\/eventos\/"/);
  assert.ok(!/mapa de demanda|radar/i.test(ler("site/index.html")));
});
