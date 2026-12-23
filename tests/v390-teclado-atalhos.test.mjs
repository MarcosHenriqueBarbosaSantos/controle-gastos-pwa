import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const app = readFileSync("js/app.js", "utf8"), html = readFileSync("index.html", "utf8"), css = readFileSync("css/style.css", "utf8");
test("teclado grande no Lançar: 12 teclas, vírgula e apagar, e troca para o teclado do celular", () => {
  assert.ok(html.includes('id="fTeclado"') && html.includes('id="fTecladoTroca"'));
  assert.ok(app.includes("data-ftecla") && app.includes('"apaga"') && app.includes("mg_teclado"));
  assert.ok(app.includes('setAttribute("inputmode", usa ? "none" : "decimal")'));
});
test("Início do motorista: quatro atalhos em quadrados", () => {
  assert.equal((app.match(/data-atalho="(vale|motorista|prints|recibo)">\$\{ico/g) || []).length, 4);
  assert.ok(app.includes("vale: () => corridaValeTela()"));
  assert.ok(css.includes(".quad-mot"));
});
