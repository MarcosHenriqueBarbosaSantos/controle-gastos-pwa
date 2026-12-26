import test from "node:test";
import assert from "node:assert/strict";
import * as R from "../js/receitas.js";
import * as MC from "../js/mercado.js";
import { limpaCardapio, datasDaSemana } from "../js/cardapio.js";
test("toda receita usa ingrediente que existe, com quantidade, refeição e modo de preparo; ids únicos", () => {
  assert.equal(new Set(R.RECEITAS.map((r) => r.id)).size, R.RECEITAS.length); assert.ok(R.RECEITAS.length >= 60);
  for (const r of R.RECEITAS) { assert.match(r.ref, /^[camljns]+$/); assert.ok(r.passos.length >= 2 && r.min > 0, r.id); assert.ok(["", "forno", "pressao"].includes(r.usa)); for (const [k, q] of Object.entries(r.ing)) assert.ok(R.INGREDIENTES[k] && q > 0, `${r.id}: ${k}`); }
  for (const g of Object.values(R.INGREDIENTES)) assert.ok(g.nome.length <= 40 && g.preco > 0 && g.vem > 0);
});
test("a semana cabe no valor, e o total é o mesmo da lista de mercado", () => {
  for (const pessoas of [1, 2, 4]) for (const orcamento of [160, 250, 500]) for (const semente of [1, 7, 99]) {
    const m = R.montaSemana({ orcamento, pessoas, semente }), ids = m.slots.map((s) => s.id);
    assert.equal(m.slots.length, 14); assert.equal(m.cabe, true, `${pessoas} ${orcamento}`); assert.ok(m.total <= orcamento);
    assert.equal(m.total, R.custoDaCompra(ids, { pessoas }));
    const { itens } = MC.juntaCompra([], R.itensDaCompra(ids, pessoas), 1, (() => { let n = 0; return () => String(++n); })());
    assert.equal(MC.totaisDaLista(itens, "", MC.montaBase(MC.dadosVazios())).todos.total, m.total);
    for (const s of m.slots) assert.ok(R.receitaDe(s.id).ref.includes(s.ref));
  }
});
test("dinheiro que não dá: avisa em vez de fingir", () => { const m = R.montaSemana({ orcamento: 50, pessoas: 4 }); assert.equal(m.cabe, false); assert.ok(m.total > 50 && m.slots.length === 14); });
test("o que a pessoa evita nunca aparece, nem na troca", () => {
  const o = { orcamento: 300, pessoas: 2, evitar: ["porco", "leite", "gluten"], refeicoes: ["c", "a", "j"] }, m = R.montaSemana(o), ruim = (id) => Object.keys(R.receitaDe(id).ing).some((k) => R.INGREDIENTES[k].tem.some((t) => o.evitar.includes(t)));
  assert.ok(!m.slots.some((s) => ruim(s.id))); assert.ok(!R.trocasPara(m.slots, 1, o).some((x) => ruim(x.id)));
  assert.ok(R.receitasQueServem({ panelas: [] }).every((r) => !r.usa));
});
test("o que já tem em casa sai da compra; ingrediente repetido vira uma linha só", () => {
  const ids = ["strogonoff", "frango-panela", "arroz-feijao-ovo"], l = R.itensDaCompra(ids, 2, ["arroz"]);
  assert.ok(!l.some((x) => x.ing === "arroz")); assert.equal(new Set(l.map((x) => x.nome)).size, l.length);
});
test("preço que a pessoa já pagou vale mais que a referência", () => {
  const d = MC.registraPreco(MC.dadosVazios(), { nome: "Arroz 1 kg", preco: 9, data: "2026-12-20" }), p = R.precosDosIngredientes("", MC.montaBase(d));
  assert.equal(p.arroz, 9); assert.equal(p.feijao, R.INGREDIENTES.feijao.preco);
  assert.equal(MC.aplicaCompra(MC.dadosVazios(), [{ nome: "Arroz 1 kg", preco: 5.2, fonte: "estimado" }], "", "2026-12-20").itens["arroz 1 kg"], undefined);
});
test("montar de novo não dobra a lista e não mexe no que está no carrinho", () => {
  let n = 0; const id = () => String(++n), a = [{ id: "x", nome: "Sabão", qtd: 1 }, { id: "p", nome: "Leite 1 litro", qtd: 1, pego: true, card: true }], l = R.itensDaCompra(["mingau"], 2);
  const r1 = MC.juntaCompra(a, l, 1, id), r2 = MC.juntaCompra(r1.itens, l, 2, id);
  assert.equal(r1.itens.length, r2.itens.length); assert.equal(r2.itens.filter((x) => x.nome === "Leite 1 litro").length, 1); assert.ok(r2.itens.some((x) => x.id === "x"));
});
test("com o que eu tenho: conta por refeição e diz o que falta", () => {
  const x = R.receitasComOQueTenho(["arroz", "feijao", "ovo"]); assert.ok(x.n.a >= 1 && x.n.j >= 2 && x.quase.length > 3);
  assert.deepEqual(x.quase.every((y) => y.faltam.filter((k) => !R.ehApoio(k)).length === 1), true); assert.equal(R.receitasComOQueTenho([]).prontas.length, 0);
});
test("cardápio guardado estranho não quebra; depois das 15 h a semana começa amanhã", () => {
  assert.deepEqual(limpaCardapio(null).slots, []); assert.equal(limpaCardapio({ slots: [{ id: "nao-existe", ref: "a", data: "2026-12-25" }] }).slots.length, 0);
  assert.equal(datasDaSemana("2026-12-31", 9, [0, 1, 2, 3, 4, 5, 6])[0], "2026-12-31"); assert.deepEqual(datasDaSemana("2026-12-31", 17, [5]), ["2027-01-01"]);
});
