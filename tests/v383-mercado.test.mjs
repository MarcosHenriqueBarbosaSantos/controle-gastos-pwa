// v383: Lista de mercado fácil (contas puras e travas do desenho).
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { chaveDeProduto, contagemDaLista, sugestoesDoMercado } from "../js/calc.js";

const app = readFileSync(new URL("../js/app.js", import.meta.url), "utf8"), css = readFileSync(new URL("../css/style.css", import.meta.url), "utf8");

test("chaveDeProduto: acento, maiúscula e plural não fazem produto diferente", () => {
  assert.equal(chaveDeProduto("Feijão"), chaveDeProduto(" feijao "));
  assert.equal(chaveDeProduto("Ovos"), chaveDeProduto("ovo"));
  assert.equal(chaveDeProduto(""), ""); assert.equal(chaveDeProduto(null), "");
  assert.notEqual(chaveDeProduto("Pão"), chaveDeProduto("Pó"));
});
test("contagemDaLista: faltam e no carrinho, sem contar apagado", () => {
  assert.deepEqual(contagemDaLista([]), { faltam: 0, noCarrinho: 0, total: 0 });
  assert.deepEqual(contagemDaLista([{ pego: true }, { pego: false }, {}, { pego: true, apagado: true }, null]), { faltam: 2, noCarrinho: 1, total: 3 });
  const quarenta = Array.from({ length: 40 }, (_, i) => ({ id: i, pego: i % 4 === 0 }));
  assert.deepEqual(contagemDaLista(quarenta), { faltam: 30, noCarrinho: 10, total: 40 });
});
test("sugestoesDoMercado: recentes primeiro, comuns depois, sem repetir e sem o que já está na lista", () => {
  const r = sugestoesDoMercado({ recentes: ["Café", "arroz"], comuns: ["Arroz", "Feijão", "Leite", "Ovos", "Pão"], naLista: [{ nome: "Leite" }, "ovo"], max: 12 });
  assert.deepEqual(r, ["Café", "arroz", "Feijão", "Pão"]);
  assert.deepEqual(sugestoesDoMercado({ comuns: ["A1", "B1", "C1"], max: 2 }), ["A1", "B1"]);
  assert.deepEqual(sugestoesDoMercado(), []);
  assert.deepEqual(sugestoesDoMercado({ comuns: ["x".repeat(60)] })[0].length, 40);
});
test("tela: linha alta, carrinho vazio/cheio, rodapé e adicionar grande, só com variáveis de cor", () => {
  assert.match(app, /carrinhoCheio:/);
  assert.match(app, /contagemDaLista\(/); assert.match(app, /sugestoesDoMercado\(/);
  assert.match(app, /id="mlNome" rows="1" maxlength="6000"/);
  assert.match(app, /Finalizar compra/);
  const bloco = css.slice(css.indexOf("/* v383: Lista de mercado fácil"));
  assert.ok(bloco.length > 500, "falta o bloco de CSS da v383");
  assert.match(bloco, /\.ml-item\{[^}]*min-height:64px/);
  assert.match(bloco, /\.ml-check\[aria-pressed="true"\][^{]*\{[^}]*var\(--series\)/);
  assert.ok(!/#[0-9a-fA-F]{3,8}\b/.test(bloco.replace(/\/\*[\s\S]*?\*\//g, "")), "o CSS da v383 não pode ter cor solta");
});
