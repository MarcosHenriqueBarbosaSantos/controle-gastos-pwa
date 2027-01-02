import test from "node:test"; import assert from "node:assert/strict";
import { limiteEstourado, faturaAlta, pesoDasParcelas, sinalDeAgora, ondePesa } from "../js/sinais.js";
import { calcMes } from "../js/calc.js";
import { revisaoDoMes } from "../js/extras.js";
const HJ = "2026-11-14", K = { id: "k", nome: "Roxo", fechamento: 1, vencimento: 8, ativo: true };
const st = (l, o = {}) => ({ lancamentos: l.map((x, i) => ({ id: String(i), descricao: "x", forma: "Pix", tipo: "Despesa", categoria: "Mercado", ...x })), fixos: [], pagos: [], faturas: [], cartoes: [], ...o });
const cart = (data, valor, x = {}) => ({ data, valor, forma: "Cartão de crédito", cartao_id: "k", ...x });
test("limite conta o que já foi comprado no cartão", () => {
  const s = st([{ data: "2026-11-02", valor: 60 }, cart("2026-11-05", 70)], { cartoes: [K] }), c = calcMes(s, "2026-11", HJ);
  assert.equal(limiteEstourado(c, { Mercado: 200 }), null);
  const u = limiteEstourado(c, { Mercado: 100 }); assert.equal(u.passa, 30);
  assert.match(sinalDeAgora(s, c, HJ, { limites: { Mercado: 100 } }).frase, /Mercado passou 30 do limite, contando o cartão/);
});
test("fatura alta só fala com duas faturas antes e diferença de verdade", () => {
  const l = [cart("2026-08-10", 100), cart("2026-09-10", 100), cart("2026-11-05", 300)];
  const f = faturaAlta(st(l, { cartoes: [K] }), HJ); assert.equal(f.acima, 200);
  assert.equal(faturaAlta(st(l.slice(1), { cartoes: [K] }), HJ), null);
  assert.equal(faturaAlta(st([...l.slice(0, 2), cart("2026-11-05", 120)], { cartoes: [K] }), HJ), null);
});
test("sem renda não há peso das parcelas, e nada a dizer devolve null", () => {
  const s = st([{ data: "2026-11-02", valor: 60 }]), c = calcMes(s, "2026-11", HJ);
  assert.equal(pesoDasParcelas(s, c, HJ), null); assert.equal(sinalDeAgora(s, c, HJ), null);
  assert.deepEqual(ondePesa(c), [{ cat: "Mercado", valor: 60, pct: 100 }]);
});
test("revisão do mês em andamento compara a previsão com o mês inteiro", () => {
  const s = st([{ data: "2026-10-05", valor: 300 }, { data: "2026-11-05", valor: 200 }, { data: "2026-11-10", valor: 80 }]), r = revisaoDoMes(s, "2026-11", HJ);
  assert.ok(r.proj > r.custo); assert.equal(r.variacao, Math.round(((r.proj - 300) / 300) * 100));
});
