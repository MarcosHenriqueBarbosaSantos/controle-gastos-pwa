// Contas em atraso: a mesma lista no Início e na tela de atrasadas, agrupada por mês, sem contar nada duas vezes.
import { test } from "node:test";
import assert from "node:assert/strict";
import { contasEmAtraso, atrasoExplicado, mesesDaFixa, CARTAO } from "../js/calc.js";

const st = () => ({
  lancamentos: [], faturas: [], cartoes: [], foraDoMes: [], pagos: [],
  fixos: [
    { id: "f1", tipo: "Despesa", descricao: "Aluguel", categoria: "Moradia", dia: 10, valor: 1000, desde: "2026-07-01", ate: null },
    { id: "f2", tipo: "Despesa", descricao: "Internet", categoria: "Moradia", dia: 20, valor: 100, desde: "2026-09-01", ate: null },
    { id: "f3", tipo: "Despesa", descricao: "Streaming", categoria: "Lazer", dia: 5, valor: 40, forma: CARTAO, cartao_id: "c1", desde: "2026-07-01", ate: null },
    { id: "r1", tipo: "Receita", descricao: "Salário", categoria: "Salário", dia: 5, valor: 3000, desde: "2026-07-01", ate: null },
  ],
});
const HOJE = "2026-11-14";

test("atraso: cada conta fixa entra uma vez por mês, entrada e conta de cartão não contam", () => {
  const at = contasEmAtraso(st(), HOJE);
  assert.equal(at.itens.filter((x) => x.titulo === "Aluguel").length, 5);   // jul, ago, set, out, nov
  assert.equal(at.itens.filter((x) => x.titulo === "Internet").length, 2);  // set, out (nov vence dia 20)
  assert.ok(!at.itens.some((x) => x.titulo === "Salário" || x.titulo === "Streaming"));
  const chaves = at.itens.map((x) => `${x.tipo}|${x.id}|${x.data}`);
  assert.equal(new Set(chaves).size, chaves.length);
});

test("atrasoExplicado: mesmo total da lista, agrupado por mês e do mais antigo ao mais novo", () => {
  const at = contasEmAtraso(st(), HOJE), ex = atrasoExplicado(at, HOJE);
  assert.equal(ex.n, at.itens.length);
  assert.equal(ex.total, at.total);
  assert.equal(ex.grupos.reduce((t, g) => t + g.total, 0).toFixed(2), at.total.toFixed(2));
  assert.deepEqual(ex.grupos.map((g) => g.mes), [...ex.grupos.map((g) => g.mes)].sort());
  assert.ok(ex.itens.every((x) => x.atraso >= 1));
  assert.equal(ex.mesesAnteriores, 6);
  assert.equal(ex.atrasoDoMes, 1);
  assert.match(ex.resumo, /6 contas de meses anteriores e 1 conta deste mês/);
  assert.deepEqual(ex.repetidas.map((r) => r.titulo), ["Aluguel"]);
});

test("atrasoExplicado: filtro por mês e lista vazia", () => {
  const at = contasEmAtraso(st(), HOJE), ex = atrasoExplicado(at, HOJE, "2026-09");
  assert.deepEqual(ex.itens.map((x) => x.titulo).sort(), ["Aluguel", "Internet"]);
  assert.equal(atrasoExplicado({ itens: [] }, HOJE).resumo, "");
  assert.equal(atrasoExplicado(undefined, HOJE).n, 0);
});

test("conta paga ou deixada de fora sai do atraso; desmarcar traz de volta (qualquer mês)", () => {
  const s = st(); s.pagos.push({ fixo_id: "f1", mes: "2026-07-01" }); s.foraDoMes.push("f1|2026-08-01");
  assert.equal(contasEmAtraso(s, HOJE).itens.filter((x) => x.titulo === "Aluguel").length, 3);
  s.pagos = []; s.foraDoMes = [];
  assert.equal(contasEmAtraso(s, HOJE).itens.filter((x) => x.titulo === "Aluguel").length, 5);
});

test("mesesDaFixa: uma linha por mês, com o estado de cada um, inclusive meses passados", () => {
  const s = st(); s.pagos.push({ fixo_id: "f1", mes: "2026-07-01" }); s.foraDoMes.push("f1|2026-08-01");
  const l = mesesDaFixa(s, "f1", HOJE), por = Object.fromEntries(l.map((x) => [x.mes, x.estado]));
  assert.equal(por["2026-07"], "paga"); assert.equal(por["2026-08"], "fora"); assert.equal(por["2026-09"], "atrasada");
  assert.equal(por["2026-11"], "atrasada"); assert.equal(por["2026-12"], "a pagar");
  assert.equal(mesesDaFixa(s, "r1", HOJE).find((x) => x.mes === "2026-07").estado, "recebida");
  assert.equal(mesesDaFixa(s, "f3", HOJE)[0].estado, "na fatura");
});

test("atrasoExplicado: recorte '<mês' deixa só os meses anteriores, com a frase pedida", () => {
  const at = contasEmAtraso(st(), HOJE), ex = atrasoExplicado(at, HOJE, "<2026-11");
  assert.equal(ex.n, 6);
  assert.equal(ex.atrasoDoMes, 0);
  assert.equal(ex.resumo, "6 contas de meses anteriores sem pagamento marcado.");
  assert.ok(ex.n < atrasoExplicado(at, HOJE).n);
});
