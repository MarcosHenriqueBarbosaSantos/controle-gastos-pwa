// v387: selo de nível/conquistas fixo no alto do app.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
const ler = (f) => fs.readFileSync(new URL("../" + f, import.meta.url), "utf8");
test("O selo existe na barra do alto, é pintado e abre as Conquistas", () => {
  assert.match(ler("index.html"), /id="modoNivel"/);
  const app = ler("js/app.js");
  assert.match(app, /function pintaSeloNivel\(\)/);
  assert.match(app, /pintaSeloNivel\(\);\n\}/);
  assert.ok(app.includes("#modoNivel, #jnNivel")); assert.ok(app.includes('id="jnNivel"'));
  assert.match(ler("css/style.css"), /\.modo-nivel\{flex:none;width:44px;height:44px/);
});
test("As Conquistas levam aos Desafios (tudo no mesmo lugar)", () => {
  const app = ler("js/app.js");
  assert.match(app, /id="cqDesafios"/);
  assert.match(app, /\$\("cqDesafios"\)\.onclick = \(\) => \{ \$\("dlg"\)\.close\(\); motoristaTela\(\); motEntra\("desafios"\); \}/);
  assert.ok(app.includes("<h3>Nível e conquistas"));
});
