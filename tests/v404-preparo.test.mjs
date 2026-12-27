import test from "node:test";
import assert from "node:assert/strict";
import * as R from "../js/receitas.js";
import { passosDe, citados, temPreparo, comNome, medidaDeCozinha, nivelDe, trensDe } from "../js/preparo.js";
import { entendeCozinha } from "../js/cozinha.js";
const texto = (r, n = 2) => passosDe(r, n).map((p) => `${p.titulo}. ${p.texto}`).join(" ");
test("toda receita tem preparo detalhado, com título e texto, e nenhuma chave sobra", () => {
  for (const r of R.RECEITAS) {
    assert.ok(temPreparo(r.id), r.id); const l = passosDe(r, 3);
    for (const p of l) { assert.ok(p.titulo && p.titulo.length <= 45, `${r.id}: ${p.titulo}`); assert.ok(p.texto.length > 20 && !/[{}|]|undefined|NaN/.test(p.texto), `${r.id}: ${p.texto}`); assert.ok(!/ {2}|^\s| ,/.test(p.texto), `${r.id}: ${p.texto}`); }
  }
});
test("o que o passo cita está nos ingredientes, e todo ingrediente aparece no preparo", () => {
  const NOME = { oleo: /óleo|frite|refog/i, alho: /alho/i, cebola: /cebola/i, molho: /molho/i, mucarela: /queijo/i, cafe: /café/i, acucar: /açúcar/i, creme: /creme/i, leite: /leite/i };
  const erros = [];
  for (const r of R.RECEITAS) {
    const c = citados(r.id), t = texto(r); for (const k of c) if (!r.ing[k]) erros.push(`${r.id} cita ${k}, que não está na lista`);
    for (const k of Object.keys(r.ing)) if (!c.has(k) && !NOME[k]?.test(t)) erros.push(`${r.id} não usa ${k}`);
    if (/alho/i.test(t) && !r.ing.alho) erros.push(`${r.id} fala de alho sem ter`); if (/cebola/i.test(t) && !r.ing.cebola) erros.push(`${r.id} fala de cebola sem ter`); if (/\bóleo\b/i.test(t) && !r.ing.oleo) erros.push(`${r.id} fala de óleo sem ter`);
  }
  assert.deepEqual(erros, []);
});
test("segurança: pressão, ponto das carnes e quem não tem a panela", () => {
  for (const r of R.RECEITAS) {
    const t = texto(r); if (/panela de pressão/.test(t)) assert.match(t, /sair sozinha/, r.id);
    if (r.ing.peito || r.ing.frango) assert.match(t, /rosad|branco|líquido tem que sair claro/, r.id); if (r.ing.moida || r.ing.bisteca || r.ing.lombo) assert.match(t, /rosad|sem vermelho|chiar/, r.id);
    if (r.usa === "forno") assert.match(t, /forno|asse/i, r.id); if (r.usa !== "forno") assert.doesNotMatch(t, /\bao forno|ligue o forno|aqueça o forno/i, r.id);
  }
});
test("as quantidades mudam com as pessoas e falam como na cozinha", () => {
  const r = R.receitaDe("arroz-feijao-ovo"); assert.notEqual(texto(r, 1), texto(r, 4)); assert.match(texto(r, 2), /4 ovos/); assert.match(texto(r, 1), /2 ovos/);
  assert.equal(comNome("arroz", 185), "1 xícara de arroz"); assert.equal(comNome("arroz", 277), "1 e 1/2 xícara de arroz"); assert.equal(comNome("ovo", 0.5), "meio ovo"); assert.equal(comNome("cebola", 65), "meia cebola"); assert.equal(comNome("moida", 220), "220 g de carne moída"); assert.equal(comNome("alho", 8), "2 dentes de alho");
  assert.equal(medidaDeCozinha("oleo", 14), "1 colher de sopa"); assert.equal(medidaDeCozinha("moida", 100), "");
});
test("pratos trabalhados: dá para achar pela dificuldade e pela fala, e quem não come camarão não recebe", () => {
  assert.ok(R.RECEITAS.length >= 155); assert.ok(R.RECEITAS.filter(R.ehEspecial).length >= 33); const n = { f: 0, m: 0, d: 0 }; for (const r of R.RECEITAS) n[nivelDe(r)]++; assert.ok(n.f > 40 && n.m > 20 && n.d >= 15, JSON.stringify(n));
  assert.ok(R.receitasQueServem({ evitar: ["camarao"] }).every((r) => !r.ing.camarao)); assert.ok(R.receitasQueServem({ evitar: ["peixe"] }).every((r) => !r.ing.camarao && !r.ing.bacalhau));
  assert.equal(entendeCozinha("quero fazer lasanha").prato, "lasanha"); assert.equal(entendeCozinha("quero fazer risoto").prato, "risoto"); assert.deepEqual(entendeCozinha("tenho camarão e feijão preto").tenho, ["camarao", "feijaopreto"]);
  assert.ok(trensDe(R.receitaDe("feijoada-completa")).includes("panela de pressão"));
});
