import test from "node:test";
import assert from "node:assert/strict";
import { leListaColada, melhorParaALista, montaBase, dadosVazios, adicionaMercado, registraPreco } from "../js/mercado.js";
const so = (t) => { const r = leListaColada(t); return [r.nomes, r.precos.map((p) => [p.nome, p.preco, p.mercado])]; };
test("lista colada: marcadores, título e repetidos", () => {
  assert.deepEqual(so("Lista de compras:\n- Arroz\n• Feijão\n[ ] Café\n1. Óleo\n2) Sal\narroz\n\n2 leites, pão e ovos"), [["Arroz", "Feijão", "Café", "Óleo", "Sal", "2 leites", "pão", "ovos"], []]);
});
test("lista colada: preços, com o mercado no título ou na linha", () => {
  assert.deepEqual(so("Assaí:\nArroz 5kg - R$ 25,90\nFeijão 8,50\nAtacadão:\nArroz 5kg 22,90\nCafé 18,90 no Dia\nSal"), [["Sal"], [["Arroz 5kg", 25.9, "Assaí"], ["Feijão", 8.5, "Assaí"], ["Arroz 5kg", 22.9, "Atacadão"], ["Café", 18.9, "Dia"]]]);
  assert.deepEqual(so("2 leites 5,49"), [[], [["2 leites", 5.49, ""]]]);
});
test("lista colada: medida com vírgula não vira dois itens; vazio não quebra", () => {
  assert.deepEqual(so("Carne 1,5 kg"), [["Carne 1,5 kg"], []]);
  for (const x of ["", null, "\n\n-\n"]) assert.deepEqual(so(x), [[], []]);
});
const REAL = `- Pão de forma \n- Manteiga\n- Café\n- Leite\n- Açúcar\n\n- Peito de frango\n- Carne bovina\n- Carne suína \n- Linguiça toscana\n- Salsicha\n\n- Arroz\n- Feijão\n- Macarrão\n- Molho de tomate\n- Farofa/farinha de mandioca\n\n- Batata\n- Batata palha\n- Maionese\n- Pão de cachorro-quente\n- Milho\n- Ovos\n\n- Tomate\n- Cebola\n- Alho\n- Alface\n- Limão\n- Cheiro-verde\n\n- Óleo\n- Sal\n- Temperos: \n- Ketchup\n- Mostarda\n\n- Água mineral 1,5 L\n- Refrigerante 2 L\n- Suco\n\n- Papel higiênico \n- Guardanapo \n- Sabão em pedra\n- Detergente \n- Desinfetante \n- Coala\n- Copo descartável \n- Pano de chão`;
test("lista colada: uma lista grande de verdade entra inteira, item por item", () => {
  const r = leListaColada(REAL), quer = REAL.split("\n").filter(Boolean).map((x) => x.replace(/^- /, "").replace(/:?\s*$/, ""));
  assert.equal(quer.length, 43); assert.deepEqual(r.nomes, quer); assert.deepEqual(r.precos, []);
  assert.deepEqual(so("Limpeza:\nSabão\nDetergente"), [["Sabão", "Detergente"], []]);
});
test("lista grande: 10 itens com preço nos dois mercados já dão a resposta; 9 não", () => {
  const itens = leListaColada(REAL).nomes.map((nome, i) => ({ id: String(i), nome, qtd: 1, preco: 0 }));
  const com = (n) => { let d = dadosVazios(); for (const m of ["Mercado A", "Mercado B"]) d = adicionaMercado(d, m).dados; for (const x of itens.slice(0, n)) { d = registraPreco(d, { nome: x.nome, mercadoId: "mercado-a", preco: 5, data: "2026-12-29", unidade: "" }); d = registraPreco(d, { nome: x.nome, mercadoId: "mercado-b", preco: 4, data: "2026-12-29", unidade: "" }); } return melhorParaALista(itens, montaBase(d), d.mercados, ""); };
  assert.equal(com(9), null); const r = com(10); assert.equal(r.nome, "Mercado B"); assert.equal(r.valor, 10); assert.equal(r.n, 10); assert.equal(r.de, 43);
});
