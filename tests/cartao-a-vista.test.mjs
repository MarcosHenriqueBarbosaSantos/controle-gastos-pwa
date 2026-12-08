import { test } from "node:test";
import assert from "node:assert/strict";
import { cartoesAVista, usoDoLimite, proximaFatura } from "../js/calc.js";

const roxo = { id: "k", nome: "Roxo", fechamento: 3, vencimento: 10 };
const azul = { id: "z", nome: "Azul", fechamento: 20, vencimento: 28 };
const compra = (id, data, valor, parcelas = 1, cartao_id = "k") => ({ id, data, descricao: id, tipo: "Despesa", categoria: "Outros", forma: "Cartão de crédito", cartao_id, parcelas, valor });
const estado = (extra = {}) => ({ pagos: [], cartoes: [roxo], faturas: [], fixos: [],
  lancamentos: [compra("geladeira", "2026-10-20", 900, 3), compra("pao", "2026-11-02", 100)], ...extra });

test("cartão à vista: fatura aberta, fecha/vence, limite e próximos meses", () => {
  const [c] = cartoesAVista(estado(), { k: 3000 }, "2026-11-02");
  assert.equal(c.nome, "Roxo");
  assert.equal(c.valor, 400);                       // parcela 1 da geladeira (300) + pão (100)
  assert.equal(c.fecha, "2026-11-03"); assert.equal(c.dias, 1); assert.equal(c.vencimento, "2026-11-10");
  assert.equal(c.perto, true);
  assert.deepEqual(c.limite, usoDoLimite(estado(), roxo, 3000, "2026-11-02"));
  assert.deepEqual(c.proximos, [{ m: "2026-12", valor: 300 }, { m: "2027-01", valor: 300 }]);
});

test("cartão à vista: bate com a tela Cartões (mesma conta de proximaFatura)", () => {
  const [c] = cartoesAVista(estado(), {}, "2026-11-02");
  assert.equal(c.valor, proximaFatura(estado(), roxo, "2026-11-02").valor);
  assert.equal(c.limite, null);                      // sem limite informado
});

test("cartão à vista: com dois cartões o de maior fatura vem primeiro; desativado fica fora", () => {
  const st = estado({ cartoes: [roxo, azul, { id: "x", nome: "Velho", fechamento: 1, vencimento: 5, ativo: false }], lancamentos: [compra("pao", "2026-11-02", 100), compra("tv", "2026-10-25", 800, 1, "z")] });
  const l = cartoesAVista(st, {}, "2026-11-02");
  assert.deepEqual(l.map((x) => x.nome), ["Azul", "Roxo"]);
});

test("cartão à vista: fatura fechada que ainda não venceu aparece à parte; paga não conta", () => {
  const st = estado({ lancamentos: [compra("a", "2026-11-02", 250), compra("b", "2026-11-04", 80)] });
  const [c] = cartoesAVista(st, {}, "2026-11-05");
  assert.deepEqual(c.fechada, { valor: 250, vencimento: "2026-11-10" });
  const paga = { id: "f", cartao_id: "k", cartao: "Roxo", vencimento: "2026-11-10", valor: 250, status: "Paga", valor_fixo: false };
  assert.equal(cartoesAVista({ ...st, faturas: [paga] }, {}, "2026-11-05")[0].fechada, null);
});

test("cartão à vista: sem cartão, lista vazia", () => {
  assert.deepEqual(cartoesAVista({ ...estado(), cartoes: [] }, {}, "2026-11-02"), []);
});
