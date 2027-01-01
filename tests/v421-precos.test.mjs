import test from "node:test";
import assert from "node:assert/strict";
import { REDES, TABELA, precoDePartida, redesParaALista } from "../js/precos.js";
import { precoEfetivo, montaBase, dadosVazios, adicionaMercado, registraPreco, leListaColada, ehListaColada, totaisDaLista, linhasDaCompra } from "../js/mercado.js";
const l = (...n) => n.map((nome) => ({ nome }));
test("tabela: 12 redes, 77 marcas, toda linha comparável (3 ou mais mercados)", () => {
  const t = Object.values(TABELA).flat(); assert.equal(REDES.length, 12); assert.equal(t.length, 77);
  for (const r of t) { assert.equal(r.length, 12); assert.ok(r.filter((x) => x > 0).length >= 3); assert.ok(r.every((x) => x >= 0 && x < 200)); }
});
test("preço de partida: nomes parecidos não se confundem e o tamanho conta", () => {
  assert.notEqual(precoDePartida("Batata palha"), precoDePartida("Batata")); assert.notEqual(precoDePartida("Pão de cachorro-quente"), precoDePartida("Pão"));
  assert.equal(precoDePartida("Arroz 5 kg"), Math.round(precoDePartida("Arroz") * 500) / 100); assert.equal(precoDePartida("arroz 1kg"), precoDePartida("Arroz"));
  assert.ok(precoDePartida("Papel higiênico") > 0); assert.equal(precoDePartida("parafuso sextavado"), 0); assert.equal(precoDePartida(""), 0);
});
test("rede: compara a mesma marca, e com poucos itens não responde", () => {
  assert.equal(redesParaALista(l("Arroz", "Feijão", "Café")), null); assert.equal(redesParaALista([]), null); assert.equal(redesParaALista(l("a", "b", "c", "d", "e", "f")), null);
  const r = redesParaALista(l("Arroz", "Feijão", "Café", "Óleo", "Açúcar", "Detergente", "Coala")); assert.equal(r.n, 6); assert.equal(r.de, 7); assert.ok(r.redes[0].pct > 0);
  for (let i = 1; i < r.redes.length; i++) assert.ok(r.redes[i - 1].pct >= r.redes[i].pct);
});
test("o preço da pessoa vale mais que o de partida", () => {
  let d = adicionaMercado(dadosVazios(), "Assaí").dados; const com = (x) => Object.assign(montaBase(x), { partida: precoDePartida }), it = { nome: "Arroz", qtd: 1, preco: 0 };
  assert.deepEqual([precoEfetivo(it, "assai", com(d)).valor, precoEfetivo(it, "assai", com(d)).fonte], [precoDePartida("Arroz"), "estimado"]);
  d = registraPreco(d, { nome: "Arroz", mercadoId: "assai", preco: 4, data: "2027-01-01", unidade: "" }); assert.equal(precoEfetivo(it, "assai", com(d)).valor, 4);
});
test("lista que virou uma linha só volta a ser itens; item comum não", () => {
  assert.deepEqual(leListaColada("- Pão de forma - Manteiga- Café - Cheiro-verde - Água 1,5 L- Suco").nomes, ["Pão de forma", "Manteiga", "Café", "Cheiro-verde", "Água 1,5 L", "Suco"]);
  assert.ok(ehListaColada("arroz\nfeijão")); for (const x of ["arroz", "pão de cachorro-quente", "arroz, feijão", "arroz - feijão", "arroz\n"]) assert.ok(!ehListaColada(x), x);
});
test("o preço médio prevê a lista, mas nunca entra na compra", () => {
  const base = Object.assign(montaBase(dadosVazios()), { partida: precoDePartida }), its = [{ id: "a", nome: "Arroz", qtd: 1, pego: true }, { id: "b", nome: "Leite", qtd: 1, preco: 5, pego: true }];
  const t = totaisDaLista(its, "", base); assert.equal(t.todos.total, Math.round((5 + precoDePartida("Arroz")) * 100) / 100); assert.equal(t.carrinho.total, 5); assert.equal(t.carrinho.semPreco, 1);
  assert.ok(!(linhasDaCompra(its, "", base)[0].preco > 0));
});
