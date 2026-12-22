// v385: temas do cartão da corrida (web e Android andam juntos).
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
const ler = (f) => fs.readFileSync(new URL("../" + f, import.meta.url), "utf8");
const app = ler("js/app.js"), css = ler("css/style.css"), java = ler("android/app/src/main/java/br/com/meugastos/app/BolhaService.java");
const temas = ["padrao", "neon", "vidro", "carbono", "radar"];

test("Os cinco temas existem no app, na prévia e no Android", () => {
  for (const t of temas) assert.ok(app.includes(`k: "${t}"`), "tema " + t + " no app");
  for (const t of temas.slice(1)) { assert.ok(css.includes(`.pc.t-${t}`), "css " + t); assert.ok(java.includes(`"${t}".equals(tema)`), "java " + t); }
});
test("O tema vai ao Android como 5º campo e tem padrão", () => {
  assert.match(app, /cv: `\$\{cv\.modelo\}\|\$\{cv\.info\.join\(","\)\}\|\$\{cv\.tam\}\|\$\{cv\.alfa\}\|\$\{cv\.tema\}`/);
  assert.match(app, /tema: TEMAS_CARTAO\.some\(\(t\) => t\.k === c\.tema\) \? c\.tema : "padrao"/);
  assert.match(java, /c\.length > 4 && !c\[4\]\.isEmpty\(\) \? c\[4\] : "padrao"/);
});
test("O painel se chama Botão flutuante", () => { assert.ok(app.includes("<h3>Botão flutuante</h3>")); assert.ok(!app.includes("Leitor de corridas")); });
