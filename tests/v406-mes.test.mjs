import test from "node:test";
import assert from "node:assert/strict";
import * as R from "../js/receitas.js";
import { limpaCardapio, datasDaSemana, porcoes, naMesa } from "../js/cardapio.js";
const semanas = (n, x = {}) => Array.from({ length: n }, () => ({ dias: 7, especiais: [0], doces: [], ...x })), aj = (m) => m.slots.filter((s) => "aj".includes(s.ref)), mis = (s) => R.misturaDe(R.receitaDe(s.id));
test("o mês: 28 dias, cada semana no valor, e quase nada repete", () => {
  for (const semente of [1, 9, 44]) {
    const m = R.montaSemanas({ orcamento: 300, pessoas: 2, semente }, semanas(4)); assert.equal(m.slots.length, 56); assert.ok(m.cabe && m.total <= 1200);
    assert.deepEqual([...new Set(m.slots.map((s) => s.dia))], Array.from({ length: 28 }, (_, i) => i)); assert.ok(new Set(m.slots.map((s) => s.id)).size >= 44, String(new Set(m.slots.map((s) => s.id)).size));
    assert.ok(new Set(aj(m).map(mis)).size >= 6); for (let d = 0; d < 28; d++) { const [a, j] = m.slots.filter((s) => s.dia === d); assert.notEqual(a.id, j.id); }
  }
});
test("a compra do mês todo, junta, não passa da soma das semanas de um jeito que surpreenda", () => {
  const m = R.montaSemanas({ orcamento: 300, pessoas: 2, semente: 3 }, semanas(4)), junto = R.custoDaCompra(m.slots.map((s) => s.id), { pessoas: 2 }); assert.ok(junto <= 1200, `${junto}`); assert.ok(Math.abs(junto - m.total) < m.total * 0.12, `${junto} ${m.total}`);
});
test("misturas: só as escolhidas no almoço e no jantar, e dá para escolher mais de uma", () => {
  for (const g of [["frango"], ["peixe", "ovo"], ["bife", "moida"], ["graos"], ["porco"]]) { const m = R.montaSemanas({ orcamento: 900, pessoas: 2, prefere: g, semente: 5 }, semanas(4, { especiais: [] })); assert.ok(aj(m).every((s) => g.includes(mis(s))), g.join()); assert.equal(new Set(aj(m).map(mis)).size, g.length, g.join()); }
  for (const [k] of R.MISTURAS) assert.ok(R.RECEITAS.filter((r) => /[aj]/.test(r.ref) && !R.ehEspecial(r) && R.misturaDe(r) === k).length >= 6, k);
});
test("mistura e o que a pessoa evita: quem evita ganha", () => {
  const m = R.montaSemanas({ orcamento: 900, pessoas: 2, prefere: ["porco", "frango"], evitar: ["porco"], semente: 2 }, semanas(2)); assert.ok(m.slots.every((s) => !Object.keys(R.receitaDe(s.id).ing).some((k) => R.INGREDIENTES[k].tem.includes("porco"))));
});
test("dias que a pessoa não cozinha e semana vazia não quebram; a escolha antiga vira misturas", () => {
  const m = R.montaSemanas({ orcamento: 300, pessoas: 2 }, [{ dias: 5 }, { dias: 0 }, { dias: 2 }]); assert.equal(m.slots.length, 14); assert.equal(Math.max(...m.slots.map((s) => s.dia)), 6);
  assert.equal(datasDaSemana("2026-12-27", 9, [1, 3], 28).length, 8); const c = limpaCardapio({ prefere: "boi", mes: true, inicio: "2026-12-27", periodo: "mes" }); assert.deepEqual(c.gosta, ["bife", "moida", "porco"]); assert.ok(c.mes && c.inicio && c.periodo === "mes");
  assert.equal(limpaCardapio({ slots: Array.from({ length: 196 }, () => ({ data: "2026-12-27", ref: "a", id: "canja" })) }).slots.length, 196);
});
test("há variedade: 190 receitas ou mais", () => assert.ok(R.RECEITAS.length >= 190));
test("porção média: adulto e criança em toda receita que dá para servir, e a criança nunca come mais", () => {
  const n = (t) => (/^(meia|meio)/.test(t) ? 0.5 : Number(t.replace(",", ".").match(/[\d.]+/)[0])); let com = 0;
  for (const r of R.RECEITAS.filter((x) => /[aj]/.test(x.ref))) { const p = R.porcoesMedias(r, 2, 1); if (p.corte) { assert.equal(p.corte, 5, r.id); com++; continue; } if (p.linhas.length) com++; assert.ok(p.meia < p.kcal); for (const x of p.linhas) assert.ok(n(x.crianca) <= n(x.adulto), `${r.id} ${x.adulto} ${x.crianca}`); }
  assert.ok(com >= 100, String(com));
});
test("dieta só para mim: a compra conta uma pessoa; no dia a dia, a casa toda", () => {
  const c = limpaCardapio({ pessoas: 3, criancas: 2, estilo: "fit", soEu: true, fator: 1.2 }); assert.equal(porcoes(c), 1.2); assert.deepEqual(naMesa(c), { pessoas: 1, criancas: 0 });
  assert.equal(porcoes({ ...c, soEu: false }), 4.2); assert.equal(porcoes({ ...c, estilo: "dia" }), 4);
});
