import test from "node:test";
import assert from "node:assert/strict";
import { desenhoDoGasto as d, desenhoDaCompra as c, desenhoDaReceita as r, DESENHO_DO_ICONE } from "../js/desenhos.js";
import { ICONES_CATEGORIA } from "../js/calc.js";
import { RECEITAS, INGREDIENTES, faixaDaSemana, fraseDoValor } from "../js/receitas.js";
test("todo desenho que a pessoa pode escolher tem figura", () => { for (const i of ICONES_CATEGORIA) assert.ok(DESENHO_DO_ICONE[i], i); });
test("o gasto ganha o desenho do que foi escrito; sem pista, o da categoria", () => {
  assert.equal(d("Transporte", "Gasolina no posto"), "⛽"); assert.equal(d("Transporte", "Pneu novo"), "🛞"); assert.equal(d("Transporte", "Oficina do Zé"), "🔧"); assert.equal(d("Transporte", ""), "🚗");
  assert.equal(d("Mercado", ""), "🛒"); assert.equal(d("Alimentação", "Carne no açougue"), "🥩"); assert.equal(d("Outros", "gasto qualquer"), "📦"); assert.equal(d(null, null), "📦");
  assert.equal(d("Transporte", "Gasolina", { Transporte: "bola" }), "⚽");
});
test("todo ingrediente e toda receita têm desenho próprio", () => { for (const g of Object.values(INGREDIENTES)) assert.notEqual(c(g.nome), "🛒", g.nome); for (const x of RECEITAS) assert.notEqual(r(x.nome), "🛒", x.nome); assert.equal(c("Pão de queijo"), "🧀"); });
test("a régua do valor: não fecha, justo e bom", () => { const f = faixaDaSemana({ pessoas: 2 }); assert.ok(f.minimo > 0 && f.minimo < f.variado); assert.equal(fraseDoValor(f.minimo - 5, f).nivel, "falta"); assert.equal(fraseDoValor(f.minimo + 5, f).nivel, "justo"); assert.equal(fraseDoValor(f.variado, f).nivel, "bom"); });
