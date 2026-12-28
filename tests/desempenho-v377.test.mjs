import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
const app = fs.readFileSync(new URL("../js/app.js", import.meta.url), "utf8");

test("resumo do Lançar só é reescrito quando muda (sem laço com o observador)", () => {
  assert.match(app, /if \(bt\.dataset\.k !== html\) \{ bt\.dataset\.k = html; bt\.innerHTML = html; \}/);
});
test("formulário Lançar fechado não agenda redesenho; ao abrir, refaz", () => {
  assert.match(app, /agendado \|\| form\.getClientRects\(\)\.length === 0/);
  assert.match(app, /classList\.add\("lancando"\); if \(S\.renderLeve\) \{ S\.renderLeve = false; renderForm\(\); \} else chipsDoForm\(\)/);
});
test("Iniciar, Pausar, Continuar e Encerrar usam o render leve (só a Jornada)", () => {
  assert.equal((app.match(/render\("leve"\)/g) || []).length, 6);   // e o Km por litro (js/tanque.js) e a jornada que já estava encerrada (v410)
  assert.match(app, /const leve = modo === "leve" && S\.loaded && noCelular\(\) && S\.view === "listas" && S\.tab === "mot";/);
  assert.match(app, /if \(leve\) renderTabs\(null\);/);
});
