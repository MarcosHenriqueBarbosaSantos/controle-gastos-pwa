import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import * as R from "../js/receitas.js";
import { limpaCardapio, porcoes } from "../js/cardapio.js";
const VEGANO = ["boi", "porco", "frango", "peixe", "ovo", "leite"], tem = (id, l) => Object.keys(R.receitaDe(id).ing).some((k) => R.INGREDIENTES[k].tem.some((t) => l.includes(t)));

test("todo ingrediente tem energia e proteína, e nenhuma receita sai do razoável", () => {
  for (const k of Object.keys(R.INGREDIENTES)) assert.ok(R.temNutricao(k), k);
  for (const r of R.RECEITAS) { const n = R.nutre(r); assert.ok(n.kcal >= 100 && n.kcal <= 950 && n.prot >= 0 && n.prot <= 70, `${r.id} ${n.kcal} ${n.prot}`); }
});
test("dia sem carne: só nos dias escolhidos não há carne; os outros continuam livres", () => {
  for (const semente of [1, 5, 40]) {
    const m = R.montaSemana({ orcamento: 600, pessoas: 2, refeicoes: ["c", "a", "j"], diasSem: [2, 4], evitarNoDia: ["boi", "porco", "frango"], semente });
    assert.equal(m.slots.length, 21); assert.ok(m.slots.filter((s) => [2, 4].includes(s.dia)).every((s) => !tem(s.id, ["boi", "porco", "frango"])));
    assert.ok(m.slots.some((s) => ![2, 4].includes(s.dia) && tem(s.id, ["boi", "porco", "frango"])));
  }
});
test("vegano com todas as refeições e sobremesa fecha a semana sem nada de origem animal", () => {
  const m = R.montaSemana({ orcamento: 600, pessoas: 1, refeicoes: ["c", "a", "l", "j", "n"], evitar: VEGANO, doces: [5], proteico: true });
  assert.equal(m.falta.length, 0); assert.equal(m.slots.length, 36); assert.ok(m.slots.every((s) => !tem(s.id, VEGANO))); assert.deepEqual(m.slots.filter((s) => s.ref === "s").map((s) => s.dia), [5]);
});
test("o que sobrou da compra é usado antes: o fermento comprado uma vez não volta para a lista", () => {
  const ids = ["bolo-fuba"], l = R.itensDaCompra(ids, 2); assert.ok(l.some((x) => x.ing === "fermento" && x.qtd === 1));
  let d = R.guardaCompra({}, l.map((x) => ({ nome: x.nome, un: x.un, qtd: x.qtd })), "2026-12-20"); assert.equal(d.fermento.q, 100);
  assert.equal(R.itensDaCompra(ids, 2, [], R.quantoTem(d)).length, 0); assert.equal(R.custoDaCompra(ids, { pessoas: 2, despensa: R.quantoTem(d) }), 0);
  const u = R.usaDaDespensa(d, "bolo-fuba", 2); assert.equal(u.despensa.fermento.q, 95); assert.equal(R.devolveADespensa(u.despensa, u.usou, "2026-12-20").fermento.q, 100);
  assert.deepEqual(R.acabando({ fermento: { q: 10 }, tomate: { q: 10 } }), ["fermento"]);
  const c = R.compraDetalhada(ids, { pessoas: 2, despensa: R.quantoTem(d) }); assert.equal(c.compra.length, 0); assert.equal(c.total, 0); assert.ok(c.itens.every((x) => x.daDespensa));
});
test("a despensa completa a compra: compra só o que falta e o total bate com a lista", () => {
  const ids = ["strogonoff", "frango-panela"], despensa = { arroz: 200 }, c = R.compraDetalhada(ids, { pessoas: 4, despensa });
  assert.equal(c.total, R.custoDaCompra(ids, { pessoas: 4, despensa })); assert.equal(c.itens.find((x) => x.ing === "arroz").qtd, 1); assert.ok(c.itens.every((x) => x.sobra >= 0 && x.usa <= x.vem));
  const m = R.montaSemana({ orcamento: 300, pessoas: 2, despensa: { arroz: 3000, feijao: 3000 } }); assert.equal(m.total, R.custoDaCompra(m.slots.map((s) => s.id), { pessoas: 2, despensa: { arroz: 3000, feijao: 3000 } }));
});
test("fresco não fica para sempre na despensa; dado estranho cai fora", () => {
  const d = R.limpaDespensa({ tomate: { q: 500, em: "2026-12-01" }, arroz: { q: 500, em: "2026-10-01" }, nada: { q: 1 }, ovo: { q: "x" } }, "2026-12-20"); assert.deepEqual(Object.keys(d), ["arroz"]);
});
test("a porção segue a meta só de quem tem meta, e sem meta nada muda", () => {
  assert.equal(R.fatorDaPorcao(0, ["a", "j"]), 1); const f = (k) => R.fatorDaPorcao(k, ["c", "a", "l", "j"], { proteico: true }); assert.ok(f(3000) > f(1600)); assert.ok(f(9000) <= 1.7 && f(500) >= 0.7);
  assert.equal(porcoes(limpaCardapio({ pessoas: 2, criancas: 1, fator: 1.5 })), 2.5); assert.equal(porcoes(limpaCardapio({ pessoas: 2, criancas: 1, fator: 1.5, estilo: "fit" })), 3);
});
test("lembrete: um evento por prato por fazer, com alarme a tempo de cozinhar e linhas curtas", () => {
  const t = R.agendaDasRefeicoes([{ data: "2026-12-26", ref: "a", id: "frango-panela" }, { data: "2026-12-26", ref: "j", id: "omelete", feito: true }], { a: "12:30" });
  assert.equal(t.match(/BEGIN:VEVENT/g).length, 1); assert.match(t, /DTSTART:20261226T123000/); assert.match(t, /TRIGGER:-PT60M/); assert.ok(t.split("\r\n").every((l) => new TextEncoder().encode(l).length <= 75));
});
test("tudo que entra dá para tirar: semana, prato, item da lista e despensa, sempre com Desfazer", () => {
  const c = readFileSync(new URL("../js/cardapio.js", import.meta.url), "utf8"), a = readFileSync(new URL("../js/app.js", import.meta.url), "utf8");
  for (const x of ["rcCancela", "rcTira", "rcTira2", "data-dx"]) assert.ok(c.includes(x), x);
  assert.match(c, /Semana cancelada/); assert.match(a, /class="ml-lixo" data-x=/); assert.match(a, /d < -80\) tiraItem/);
});
