import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { trocaDeDono, poeNaEspera, semVelhos, temGasto, camposMudados, armario, apagaRascunhos, VALE_MS } from "../js/rascunho.js";
import { atalhosDoLancar } from "../js/calc.js";
const app = readFileSync(new URL("../js/app.js", import.meta.url), "utf8");
const caixa = () => { const d = {}; return Object.defineProperties(d, { getItem: { value: (k) => d[k] ?? null }, setItem: { value: (k, v) => { d[k] = String(v); } }, removeItem: { value: (k) => { delete d[k]; } } }); };

test("espera: guarda o gasto começado, sem repetir, no máximo seis, e ignora formulário vazio", () => {
  let l = poeNaEspera([], { valor: "", desc: " " }, 1); assert.equal(l.length, 0);
  for (const v of ["10", "20", "20", "30", "40", "50", "60", "70"]) l = poeNaEspera(l, { tipo: "Despesa", valor: v, desc: "" }, 5);
  assert.deepEqual(l.map((x) => x.valor), ["70", "60", "50", "40", "30", "20"]);
  assert.equal(temGasto({ valor: "", desc: "Feira" }), true);
});
test("rascunho vale 24 horas e dado estragado não quebra", () => {
  const agora = 1e12, r = { valor: "5", em: agora - VALE_MS - 1 }, bom = { valor: "6", em: agora - 1000 };
  assert.deepEqual(semVelhos({ espera: [r, bom, null, 3], forms: { a: { em: agora, campos: {} }, b: { em: agora, campos: { x: "1" } } } }, agora), { espera: [bom], forms: { b: { em: agora, campos: { x: "1" } } } });
  assert.deepEqual(semVelhos(null), { espera: [], forms: {} });
});
test("só o que a pessoa mudou é guardado, e senha nunca", () => {
  const c = (o) => ({ tagName: "INPUT", type: "text", dataset: {}, defaultValue: "", value: "", ...o });
  assert.deepEqual(camposMudados([c({ id: "a", value: "oi" }), c({ id: "b", value: "10", defaultValue: "10" }), c({ id: "s", type: "password", value: "x" }), c({ dataset: { ag: "uber" }, value: "85" }), c({ id: "k", type: "checkbox", checked: true, defaultChecked: false })]), { a: "oi", "ag:uber": "85", k: true });
});
test("cada conta tem o seu armário e sair apaga todos", () => {
  const ls = caixa(), a = armario("a", { ls }), b = armario("b", { ls });
  a.muda((d) => { d.espera = poeNaEspera(d.espera, { valor: "9" }); });
  assert.equal(b.le().espera.length, 0); assert.equal(a.le().espera[0].valor, "9");
  ls.setItem("cg-letra", "maior"); apagaRascunhos(ls); assert.deepEqual(Object.keys(ls), ["cg-letra"]);
});
test("atalhos: água, café e lanche sempre lá; o preço vem da última vez; assinatura do mês não entra", () => {
  const g = (descricao, data, valor) => ({ tipo: "Despesa", descricao, data, valor, categoria: "Lazer", forma: "Pix" });
  assert.deepEqual(atalhosDoLancar([], "2026-11-14").map((x) => [x.descricao, x.valor]), [["Água", 0], ["Café", 0], ["Lanche", 0]]);
  const r = atalhosDoLancar([g("Streaming", "2026-10-10", 44.9), g("Streaming", "2026-11-10", 44.9), g("Pão", "2026-11-01", 8), g("Pão", "2026-11-05", 8), g("Pão", "2026-11-10", 8), g("agua", "2026-11-02", 3)], "2026-11-14");
  assert.deepEqual(r.map((x) => [x.descricao, x.valor]), [["Pão", 8], ["Água", 3], ["Café", 0], ["Lanche", 0]]);
});
test("o app usa o rascunho: fechar guarda, falar guarda e volta, e os formulários têm nome", () => {
  assert.match(app, /if \(S\.listaFinalizando\) limpaForm\(\); else deixaEsperando\(\);/);
  assert.match(app, /deixaEsperando\(true\)/);
  for (const n of ["fixa-", "cartao", "fatura", "dia-", "ganho-", "turno-"]) assert.ok(app.includes(`data-rascunho="${n}`), n);
  for (const n of ["fixa-", "cartao", "fatura", "turno-"]) assert.ok(app.includes(`rascunhos.limpa("${n}`), n);
});
test("trajetos e endereços são de uma conta só: outra conta no mesmo aparelho não vê", () => {
  const g = new Map(), ls = { getItem: (k) => g.get(k) ?? null, setItem: (k, v) => g.set(k, v), removeItem: (k) => g.delete(k) }, K = ["cg-trilhas"];
  trocaDeDono(K, "a", ls); ls.setItem("cg-trilhas", "do A");
  trocaDeDono(K, "a", ls); assert.equal(ls.getItem("cg-trilhas"), "do A", "a mesma conta não perde nada");
  trocaDeDono(K, "b", ls); assert.equal(ls.getItem("cg-trilhas"), null, "B não vê o de A"); ls.setItem("cg-trilhas", "do B");
  trocaDeDono(K, "a", ls); assert.equal(ls.getItem("cg-trilhas"), "do A", "A volta e acha o seu");
  trocaDeDono(K, "b", ls); assert.equal(ls.getItem("cg-trilhas"), "do B");
  assert.match(app, /excluirConta\(\); S\.store\.esqueceCopia\?\.\(\); limpaAparelho\(\)/);
});
