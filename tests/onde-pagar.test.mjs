import test from "node:test";
import assert from "node:assert/strict";
import { EMPRESAS, tipoDaConta, linkSeguro, lugarDaConta, chaveDaConta } from "../js/onde-pagar.js";
test("onde pagar: toda empresa tem site https, nome e id sem repetir", () => {
  const l = Object.values(EMPRESAS).flat(); assert.equal(new Set(l.map((e) => e[0])).size, l.length);
  for (const [id, nome, url] of l) { assert.ok(nome, id); assert.equal(linkSeguro(url), url, id); }
});
test("onde pagar: acha a empresa pelo nome da conta e não chuta", () => {
  assert.equal(lugarDaConta("Luz Enel").e, "enel"); assert.equal(lugarDaConta("Condomínio LLZ").e, "llz"); assert.equal(lugarDaConta("Internet Vivo").e, "vivo"); assert.equal(lugarDaConta("Light").e, "light");
  for (const t of ["Conta de luz", "Academia light", "Aluguel", "Equatorial", "Curso ao vivo", "Presente do Tim"]) assert.equal(lugarDaConta(t), null, t);
  assert.equal(tipoDaConta("Conta de luz"), "luz"); assert.equal(tipoDaConta("Condomínio"), "cond"); assert.equal(tipoDaConta("Sabesp"), "agua"); assert.equal(tipoDaConta("Aluguel"), "");
});
test("onde pagar: o que a pessoa guardou vale mais, e dá para tirar", () => {
  const k = chaveDaConta("Conta de Luz");
  assert.equal(lugarDaConta("conta de luz", { [k]: { e: "cemig", cod: "123" } }).cod, "123");
  assert.equal(lugarDaConta("conta de luz", { [k]: { url: "http://www.minhaluz.com.br/x" } }).url, "https://www.minhaluz.com.br/x");
  assert.equal(lugarDaConta("conta de luz", { [k]: { url: "https://a.com.br/", nome: "Síndico" } }).nome, "Síndico");
  assert.equal(lugarDaConta("Luz Enel", { [chaveDaConta("Luz Enel")]: { nao: 1 } }), null);
});
test("onde pagar: link perigoso não entra", () => {
  for (const t of ["javascript:alert(1)", "data:text/html,x", "ftp://a.com", "https://enel.com.br@golpe.com", "texto solto", "semponto", ""]) assert.equal(linkSeguro(t), "", t);
  assert.equal(linkSeguro("condominio.com.br/boleto"), "https://condominio.com.br/boleto");
});
