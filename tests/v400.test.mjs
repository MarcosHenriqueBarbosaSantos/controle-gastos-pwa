import { test } from "node:test";
import assert from "node:assert/strict";
import * as R from "../js/receitas.js";
import * as C from "../js/comida.js";
import { cartaoDaConquista, emLinhas } from "../js/postal.js";
import { limpaCardapio } from "../js/cardapio.js";
import { conquistas } from "../js/extras.js";

const gosta = (m, p) => m.slots.filter((s) => R.ehDaPreferencia(R.receitaDe(s.id), p)).length;
test("prefere carne ou frango: vale na semana inteira quando o dinheiro dá", () => {
  for (const p of ["carne", "boi", "frango"]) for (const semente of [1, 7, 30]) { const m = R.montaSemana({ orcamento: 600, pessoas: 2, prefere: p, semente }); assert.equal(gosta(m, p), 14, p); assert.equal(m.cedeu, false); }
});
test("dinheiro curto: a semana cabe assim mesmo, e o app avisa que cedeu", () => {
  const f = R.faixaDaSemana({ pessoas: 2, prefere: "boi", especiais: [0] }), m = R.montaSemana({ orcamento: f.minimo, pessoas: 2, prefere: "boi", especiais: [0] });
  assert.ok(m.cabe && m.total <= f.minimo && m.cedeu); assert.equal(f.minimo, R.faixaDaSemana({ pessoas: 2 }).minimo);
});
test("preferência não passa por cima do dia sem carne nem do que a pessoa evita", () => {
  const m = R.montaSemana({ orcamento: 900, pessoas: 2, prefere: "boi", evitar: ["porco"], diasSem: [1, 3], evitarNoDia: ["boi", "porco", "frango"], especiais: [1] }), tem = (id, ts) => Object.keys(R.receitaDe(id).ing).some((k) => R.INGREDIENTES[k].tem.some((t) => ts.includes(t)));
  assert.equal(m.slots.length, 14); assert.ok(m.slots.every((s) => !tem(s.id, ["porco"]))); assert.ok(m.slots.filter((s) => [1, 3].includes(s.dia)).every((s) => !tem(s.id, ["boi", "frango"])));
});
test("prato especial só no dia escolhido, e só um", () => {
  for (const semente of [2, 9, 77]) { const e = (o) => R.montaSemana({ orcamento: 900, pessoas: 3, semente, ...o }).slots.filter((s) => R.ehEspecial(R.receitaDe(s.id))); assert.equal(e({}).length, 0); assert.deepEqual(e({ especiais: [4] }).map((s) => [s.dia, s.ref]), [[4, "a"]]); assert.equal(e({ especiais: [4], panelas: [] }).length, 1); }
  assert.deepEqual(limpaCardapio({}).especiais, [0]); assert.deepEqual(limpaCardapio({ especiais: [] }).especiais, []); assert.deepEqual(limpaCardapio({ prefere: "xx" }).gosta, []); assert.deepEqual(limpaCardapio({ prefere: "frango" }).gosta, ["frango"]);
});
test("o prato na dieta: segue a meta, não passa do que resta e nunca some", () => {
  const l = R.receitaDe("lasanha-carne"), n = R.nutre(l).kcal, p = (o) => R.porcaoNaDieta(l, { ref: "a", ...o });
  assert.ok(p({ kcal: 1500 }) < 1 && p({ kcal: 3200 }) > 1); assert.ok(p({ kcal: 2600, resta: 450 }) * n <= 480); assert.equal(p({ kcal: 2000, resta: 0 }), 0.5); assert.equal(p({ kcal: 0 }), 1);
});
test("pedaços: a divisão fica perto da parte da pessoa", () => {
  assert.equal(R.pedacos(1, 1), null); assert.deepEqual(R.pedacos(1, 3), { n: 3, k: 1 });
  for (const gente of [2, 3, 5, 8]) for (const s of [0.5, 0.7, 1.3, 1.7]) { const t = gente - 1 + s, x = R.pedacos(s, t); assert.ok(Math.abs(x.k / x.n - s / t) / (s / t) < 0.16, `${gente} ${s} ${x.k}/${x.n}`); assert.ok(x.k >= 1 && x.k < x.n); }
});
const le = (t) => C.entendeComida(t).itens.map((x) => `${x.id}*${x.q}`).join(" ");
test("anotar por texto ou voz: comida, quantidade, gramas e medida", () => {
  for (const [t, e] of [["comi 2 ovos, arroz e feijão e um refri", "ovo*1 arrozfeijao*1 refri*1"], ["três fatias de pizza e 2 cervejas", "pizza*3 cerveja*2"], ["café com leite e pão com queijo", "cafeleite*1 queijo*1"], ["1 ovo", "ovo*0.5"], ["café da manhã: pão com manteiga e café", "pao*1 cafe*1"], ["240g de frango com batata doce e salada", "frango*2 batatadoce*1 salada*1"], ["pão de queijo", "paoqueijo*1"], ["meio prato de macarrão", "macarrao*0.5"], ["bolo de chocolate", "bolo*1"], ["meia pizza", "pizza*4"], ["2 copos de leite, whey e banana", "leite*2 whey*1 banana*1"]]) assert.equal(le(t), e, t);
  assert.deepEqual(C.entendeComida("quiabo com angu"), { itens: [], sobrou: ["quiabo angu"] }); for (const x of ["", null, "   ", "12345", "<b>x</b>"]) assert.ok(Array.isArray(C.entendeComida(x).itens));
  assert.equal(C.nomeComQtd({ id: "ovo", nome: "Ovos", q: 0.5 }), "Ovos (1)"); assert.equal(C.nomeComQtd({ id: "pizza", nome: "Pizza", q: 3 }), "3 × Pizza");
});
test("toda comida que o app entende existe, com calorias coerentes", () => { const ids = [...C.COMIDAS, ...C.MAIS_COMIDAS].map((x) => x.id); assert.equal(new Set(ids).size, ids.length); for (const x of C.MAIS_COMIDAS) assert.ok(x.kcal > 0 && x.kcal < 800 && x.prot * 4 <= x.kcal * 1.1, x.id); });
test("dentro da dieta ou não: com folga de 5%, e nada para quem não tem conta de calorias", () => {
  const s = (kcal) => C.situacaoDaDieta(C.resumoDoDia(kcal ? [{ kcal, prot: 0 }] : [], { kcal: 2000, prot: 100 }));
  assert.deepEqual([0, 900, 1900, 2090, 2300].map((k) => s(k).id), ["nada", "dentro", "completa", "completa", "passou"]); assert.equal(s(2300).passou, 300); assert.equal(C.situacaoDaDieta(C.resumoDoDia([], { kcal: 0, agua: 2 })), null);
});
test("o cartão de conquista nunca leva dinheiro", () => {
  const l = conquistas({ lancamentos: [], config: {}, fixos: [], cartoes: [] }, "2026-12-26"); assert.ok(l.length > 10);
  for (const c of l) { const p = cartaoDaConquista(c); assert.ok(!/R\$|reais/i.test(JSON.stringify(p)), c.id); assert.ok(p.titulo && p.emoji); }
  assert.equal(cartaoDaConquista({ id: "seq7", icone: "fogo", titulo: "7 dias anotando", texto: "x" }).numero, "7"); assert.ok(emLinhas("uma frase bem comprida que não cabe", 10, (t) => t.length, 2).length <= 2);
});
