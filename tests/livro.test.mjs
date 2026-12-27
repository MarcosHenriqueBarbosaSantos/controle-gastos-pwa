/* O banco de receitas (js/livro.js): todo prato tem conta e preparo certos, e a pessoa acha o que pergunta. */
import test from "node:test";
import assert from "node:assert/strict";
import * as R from "../js/receitas.js";
import * as L from "../js/livro.js";
import { passosDe, nivelDe } from "../js/preparo.js";
import { limpaCardapio } from "../js/cardapio.js";
const l = L.livro();
test("são mais de 10 mil pratos, sem nome nem código repetido, em todos os capítulos", () => {
  assert.ok(l.length >= 10000, String(l.length)); assert.equal(new Set(l.map((r) => r.nome)).size, l.length); assert.equal(new Set(l.map((r) => r.id)).size, l.length);
  for (const [k] of L.CAPITULOS) assert.ok(l.filter((r) => r.livro === k).length >= 100, k); for (const [k, , f] of L.FILTROS) assert.ok(l.filter(f).length >= 100, k);
});
test("em todo prato: o que o passo cita está na lista, nada sobra, e o texto fecha", () => {
  const N = { oleo: /óleo/i, alho: /(^|[^\p{L}])alho/iu, cebola: /cebola/i }, erros = [];
  for (const r of l) {
    const raw = r.modo.join(" "), ps = passosDe(r, 3), t = ps.map((p) => `${p.titulo}. ${p.texto}`).join(" "), cit = [...raw.matchAll(/\{(\w+)/g)].map((m) => m[1]), inteiros = [...raw.matchAll(/\{(\w+)\}/g)].map((m) => m[1]);
    for (const k of cit) if (!r.ing[k]) erros.push(`${r.id} cita ${k}`); for (const k of Object.keys(r.ing)) if (!cit.includes(k) && !N[k]?.test(t)) erros.push(`${r.id} não usa ${k}`);
    for (const k in N) if (N[k].test(t) && !r.ing[k]) erros.push(`${r.id} fala de ${k}`); if (new Set(inteiros).size !== inteiros.length) erros.push(`${r.id} repete quantidade`);
    if (/[{}|]|undefined|NaN| {2}| ,|\.\./.test(t) || ps.some((p) => !p.titulo || p.titulo.length > 45 || p.texto.length < 20) || /undefined| {2}|,,/.test(r.nome)) erros.push(`${r.id} texto`);
  }
  assert.deepEqual(erros.slice(0, 5), []);
});
test("em todo prato: ponto da carne, panela de pressão e forno; calorias e proteína possíveis", () => {
  const erros = [];
  for (const r of l) {
    const t = passosDe(r, 2).map((p) => p.texto).join(" "), n = R.nutre(r); if (["peito", "frango", "moida", "lombo", "bisteca"].some((k) => r.ing[k]) && !/rosad/.test(t)) erros.push(`${r.id} ponto`);
    if (/panela de pressão/.test(t) !== (r.usa === "pressao") || (/pressão/.test(t) && !/sair sozinha/.test(t))) erros.push(`${r.id} pressão`); if (/\bforno\b/i.test(t) !== (r.usa === "forno")) erros.push(`${r.id} forno`);
    if (n.kcal < 60 || n.kcal > 950 || n.prot > 70) erros.push(`${r.id} ${n.kcal} ${n.prot}`);
  }
  assert.deepEqual(erros.slice(0, 5), []);
});
test("a pessoa pergunta do jeito dela e acha", () => {
  const um = (t, o) => L.procura(t, o)[0]?.nome || "";
  assert.match(um("como faz esfiha de carne"), /^Esfiha aberta de carne moída/); assert.match(um("quero uma feijoada"), /Feijoada/i); assert.match(um("smoothie de morango"), /^Vitamina de .*morango/i); assert.match(um("kibe de abobora"), /^Quibe de abóbora/);
  assert.ok(L.procura("doce de banana").every((r) => r.ref.includes("s"))); assert.ok(L.procura("comida árabe").length > 300); assert.ok(L.falouDePrato("como faz quibe")); assert.match(um("dogão"), /^Cachorro-quente/); assert.match(um("cuscuz com carne seca"), /carne-seca/); assert.ok(L.procura("hamburguer vegano").length > 20); assert.ok(L.procura("hamburguer vegano").every(L.semBicho)); assert.equal(L.procura("xyzabc").length, 0);
  assert.ok(L.procura("pizza", { evitar: ["leite"], panelas: [] }).every((r) => !r.ing.mucarela && !r.usa)); assert.ok(L.falouDePrato("como faz esfiha")); assert.ok(!L.falouDePrato("tenho ovo e pão"));
});
test("o prato do banco vale na semana: guarda, compra, despensa e agenda", () => {
  const r = l.find((x) => /^Esfiha/.test(x.nome)), c = limpaCardapio({ slots: [{ data: "2026-12-28", ref: "j", id: r.id }, { data: "2026-12-29", ref: "j", id: "lv.esfiha.nao.existe.x" }] });
  assert.equal(c.slots.length, 1); assert.equal(R.receitaDe(r.id).nome, r.nome); assert.ok(R.custoDaCompra([r.id], { pessoas: 4 }) > 0); assert.ok(R.itensDaCompra([r.id], 2).some((x) => x.ing === "trigo")); assert.ok(["f", "m", "d"].includes(nivelDe(r)));
  for (const x of l) if (R.receitaDe(x.id)?.nome !== x.nome) assert.fail(x.id);
});
test("um ano de almoços quase sem repetir, dentro do valor, e monta rápido", () => {
  const vistos = new Set(), o = { orcamento: 260, pessoas: 2, dias: 7, refeicoes: ["a"] }; let antes = [], pior = 0;
  for (let s = 0; s < 54; s++) { const t = performance.now(), r = R.montaSemana({ ...o, semente: s + 1, vistos: antes, mais: L.amostra(1000 + s * 31) }); pior = Math.max(pior, performance.now() - t); assert.ok(r.cabe, `semana ${s}`); antes = [...antes, ...r.slots.map((x) => x.id)]; r.slots.forEach((x) => vistos.add(x.id)); }
  assert.ok(vistos.size >= 350, String(vistos.size)); assert.ok(pior < 2500, String(pior));
  for (const r of L.amostra(5, { evitar: ["boi", "porco", "frango", "peixe", "ovo", "leite"], panelas: [] })) assert.ok(L.semCarne(r) && !r.usa);
});
