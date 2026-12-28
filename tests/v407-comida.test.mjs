/* v407: comida. Ordem do preparo, espera, procura com "sem", restrição nova na semana e contas da compra. */
import test from "node:test";
import assert from "node:assert/strict";
import * as R from "../js/receitas.js";
import { livro, procura, amostra, capituloDe } from "../js/livro.js";
import { passosDe, esperaDe, comecaNaVespera } from "../js/preparo.js";
import { entendeCozinha, receitasParaAgora } from "../js/cozinha.js";
import { oQueCabe } from "../js/comida.js";
import { corredorDoItem } from "../js/extras.js";
import { desenhoDaCompra } from "../js/desenhos.js";

const tudo = [...R.RECEITAS, ...livro()], temQueijo = (r) => ["mucarela", "coalho", "ricota", "parmesao", "requeijao"].some((k) => r.ing[k]);
const limpa = (r, evitar) => !Object.keys(r.ing).some((k) => evitar.includes(`i:${k}`) || R.INGREDIENTES[k].tem.some((t) => evitar.includes(t)));

test("o que fica de molho na véspera é sempre o primeiro passo", () => {
  for (const r of livro().filter(comecaNaVespera)) assert.match(r.modo[0].split("|")[0], /véspera/, r.nome);
});
test("a mistura rápida sai da panela por último e nenhum passo se perde", () => {
  const r = livro().find((x) => /^lv\.pf\.frangog\.arroz/.test(x.id)), t = passosDe(r, 2).map((p) => p.titulo), i = t.findIndex((x) => /^Grelhe/.test(x));
  assert.ok(i > t.findIndex((x) => /arroz/i.test(x)) && i === t.length - 2, t.join(" > "));
  for (const x of livro()) { assert.equal(new Set(x.modo).size, x.modo.length, x.nome); assert.ok(x.modo.length >= 2, x.nome); }
});
test("o nome não repete 'e' na lista e continua único", () => {
  const l = livro().map((r) => r.nome); assert.equal(new Set(l).size, l.length);
  assert.ok(!l.some((n) => /alface e [a-z]+ e molho/.test(n) || /com dendê com|com limão com/.test(n)));
});
test("o tempo avisa a véspera e as horas de geladeira", () => {
  assert.equal(esperaDe(R.receitaDe("mousse-chocolate")), "mais 3 h na geladeira");
  assert.equal(esperaDe(R.receitaDe("pudim-panela")), "mais 4 h na geladeira");
  assert.equal(esperaDe(livro().find((r) => /^lv\.homus/.test(r.id))), "comece na véspera");
});
test("procura com 'sem' tira o que a pessoa disse", () => {
  for (const [q, ok] of [["pizza sem queijo", (r) => !temQueijo(r)], ["sanduíche sem carne de porco", (r) => limpa(r, ["porco"])], ["bolo sem ovo nem leite", (r) => limpa(r, ["ovo", "leite"])], ["macarrão que não leva leite", (r) => limpa(r, ["leite"])], ["tapioca sem manteiga", (r) => !r.ing.margarina]]) {
    const l = procura(q); assert.ok(l.length > 3, q); assert.ok(l.every(ok), `${q}: ${l.find((r) => !ok(r))?.nome}`);
  }
  assert.equal(capituloDe(R.RECEITAS.find((r) => /bolonhesa/.test(r.nome))), "massa");
});
test("'O que dá para fazer?' entende vegano, vegetariano e alergia", () => {
  for (const [q, e] of [["sou vegano, tenho arroz", ["boi", "porco", "frango", "peixe", "ovo", "leite", "i:mel"]], ["somos vegetarianos, tenho arroz", ["boi", "porco", "frango", "peixe"]], ["tenho alergia a camarão e tenho arroz", ["camarao"]], ["intolerância a lactose, tenho banana", ["leite"]]]) {
    for (const hora of [7, 12, 20]) assert.ok(receitasParaAgora(entendeCozinha(q), { hora }).every((x) => limpa(x.r, e)), q);
  }
  assert.deepEqual(entendeCozinha("tenho alergia a camarão e tenho arroz").tenho, ["arroz"]);
});
test("para agora: o que precisa de véspera não vem antes do que dá para fazer na hora", () => {
  const l = receitasParaAgora(entendeCozinha("tenho arroz e feijão"), { hora: 12 }).map((x) => comecaNaVespera(x.r)); assert.equal(l.lastIndexOf(false) < (l.indexOf(true) < 0 ? 99 : l.indexOf(true)), true);
});
test("a semana e as trocas nunca trazem o que a pessoa não come", () => {
  for (const e of [["boi", "porco", "frango", "peixe", "camarao", "ovo", "leite", "i:mel"], ["gluten"], ["leite"], ["i:soja"]]) for (let s = 1; s < 5; s++) {
    const o = { pessoas: 2, orcamento: 40000, refeicoes: ["c", "a", "l", "j"], dias: 7, evitar: e, semente: s, mais: amostra(s, { evitar: e, tem: [] }) }, m = R.montaSemana(o);
    assert.ok(m.slots.length); for (const x of m.slots) assert.ok(limpa(R.receitaDe(x.id), e), x.id);
    for (const x of R.trocasPara(m.slots, 0, o)) assert.ok(limpa(R.receitaDe(x.id), e), x.id);
  }
});
test("a compra diz em quantos pratos usa, também nas receitas do livro", () => {
  const r = livro()[0], d = R.compraDetalhada([r.id], { pessoas: 2 }); assert.ok(d.itens.length && d.itens.every((i) => i.pratos === 1));
});
test("poucos potes caros por semana, e o que tem em casa entra", () => {
  const caros = ["azeite", "ricota", "coalho", "cogumelo", "palmito", "tahine", "mel", "gergelim", "castanha", "uvapassa", "dende", "pastamend"];
  for (let s = 1; s < 30; s++) { const u = new Set(amostra(s, { tem: [] }).flatMap((r) => Object.keys(r.ing)).filter((k) => caros.includes(k))); assert.ok(u.size <= 1, [...u].join()); }
});
test("dica do que comer respeita 'não gosto de'", () => {
  assert.equal(R.podeComer("atum", ["i:atum"]), false); assert.equal(R.podeComer("atum", []), true);
  assert.ok(R.proteinaBarata().some((x) => x.ing === "soja") && !R.proteinaBarata(undefined, ["i:soja"]).some((x) => x.ing === "soja"));
  const r = { conta: true, falta: 900, faltaP: 60 }, antes = oQueCabe(r); assert.ok(antes.length && antes.every((c) => !oQueCabe(r, ["i:ovo", "i:peito", "i:tilapia", "i:coxao", "i:atum", "i:whey", "i:iogurte"]).some((x) => x.id === c.id) || !["ovo", "frango", "peixe", "carne", "atum", "whey", "iogurte"].includes(c.id)));
});
test("lembrete: prato de véspera ganha alarme um dia antes", () => {
  const h = livro().find(comecaNaVespera), t = R.agendaDasRefeicoes([{ data: "2026-11-20", ref: h.ref[0], id: h.id }], { a: "12:00", j: "19:00", l: "16:00" }, undefined, comecaNaVespera);
  assert.match(t, /TRIGGER:-P1D/); assert.match(t, /Comece hoje/);
});
test("mercado: corredor e desenho certos", () => {
  for (const [n, c] of [["Batata-doce", "Hortifruti"], ["Ervilha em lata", "Mercearia"], ["Mostarda 200 g", "Mercearia"], ["Mel 280 g", "Mercearia"], ["Feijão-preto 1 kg", "Mercearia"], ["Grão-de-bico 500 g", "Mercearia"], ["Carne-seca 500 g", "Açougue e peixaria"], ["Melancia", "Hortifruti"], ["Melão", "Outros"]]) assert.equal(corredorDoItem(n), c, n);
  assert.equal(desenhoDaCompra("Óleo de soja 900 ml"), "🛢️");
});
