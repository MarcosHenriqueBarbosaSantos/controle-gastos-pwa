import test from "node:test"; import assert from "node:assert/strict";
import { montaLote, planoDoLote, vaiAoFreezer, paraDescongelar, quantosPratos } from "../js/marmita.js";
import { leRotulo, contaBate, altoEm, cabeHojeORotulo, boaProteina } from "../js/rotulo.js";
import { receitaDe, RECEITAS, ehMarmita, montaSemanas, compraDetalhada, fraseDoUso, misturaDe, emUnidades, emQuilos } from "../js/receitas.js";
import { limpaCardapio } from "../js/cardapio.js";

const dias = ["2026-12-27", "2026-12-28", "2026-12-29", "2026-12-30", "2026-12-31", "2027-01-01", "2027-01-02"], semana = dias.flatMap((data) => ["c", "a", "j"].map((ref) => ({ data, ref, id: ref === "c" ? "pao-ovo" : "frango-panela", feito: false })));
test("cozinhar num dia só: poucos pratos, todos bons de guardar, e o café não muda", () => {
  for (let semente = 1; semente < 25; semente++) {
    const r = montaLote(semana, { dia: dias[0], semente, orcamento: 400 }), l = r.slots.filter((s) => s.ref !== "c"), ids = [...new Set(l.map((s) => s.id))]; assert.equal(r.slots.length, semana.length); assert.equal(ids.length, 4); assert.ok(ids.every((id) => vaiAoFreezer(receitaDe(id)) && ehMarmita(receitaDe(id)))); assert.ok(r.slots.filter((s) => s.ref === "c").every((s) => s.id === "pao-ovo"));
    for (const d of dias) { const x = l.filter((s) => s.data === d); assert.notEqual(x[0].id, x[1].id, "almoço e jantar diferentes"); } assert.ok(new Set(ids.map((id) => misturaDe(receitaDe(id)))).size >= 3, "misturas diferentes");
    const p = planoDoLote(r.slots, dias[0], 2); assert.equal(p.potes, 28); assert.equal(p.pratos.reduce((t, x) => t + x.geladeira, 0), 16); assert.ok(p.min >= 60 && p.min <= 300, String(p.min));
  }
  assert.equal(montaLote([semana[0]], { dia: dias[0] }), null); assert.deepEqual([1, 5, 7, 14].map(quantosPratos), [1, 2, 3, 4]);
});
test("marmita respeita o que a pessoa evita e o dia sem carne", () => {
  const r = montaLote(semana, { dia: dias[0], semente: 3, evitar: ["boi", "leite"], evitarNoDia: ["boi", "porco", "frango", "peixe"], semCarne: (d) => d === dias[5] }); assert.ok(r); const sem = (id, l) => !["acem", "coxao", "moida", ...l].some((k) => receitaDe(id).ing[k]);
  for (const s of r.slots.filter((x) => x.ref !== "c")) { assert.ok(sem(s.id, ["mucarela", "leite"]), s.id); if (s.data === dias[5]) assert.ok(sem(s.id, ["peito", "frango", "bisteca", "calabresa", "atum", "sardinha", "tilapia"]), s.id); }
});
test("o que não vai ao freezer fica de fora, e o pote de amanhã avisa na véspera", () => {
  const bons = RECEITAS.filter(vaiAoFreezer); assert.ok(bons.length >= 12, String(bons.length)); assert.ok(bons.every((r) => !r.ing.batata && !r.ing.creme && !r.ing.alface && !/salada/i.test(r.nome)));
  assert.equal(paraDescongelar(semana, dias[0], dias[2]).length, 0); assert.equal(paraDescongelar(semana, dias[0], dias[4]).length, 2);
});
const NOVO = "INFORMAÇÃO NUTRICIONAL\nPorções por embalagem: 5\nPorção: 30 g (3 biscoitos)\n100 g 30 g %VD*\nValor energético (kcal) 489 147 7\nCarboidratos (g) 63 19 6\nAçúcares totais (g) 30 9\nAçúcares adicionados (g) 28 8,4 17\nProteínas (g) 6,5 2 4\nGorduras totais (g) 23 6,9 11\nGorduras saturadas (g) 11 3,3 17\nFibras alimentares (g) 2,1 0,6 2\nSódio (mg) 210 63 3";
const ANTIGO = "Porção de 170 g (1 pote)\nQuantidade por porção %VD\nValor energético 98 kcal = 412 kJ 5%\nCarboidratos 9,0 g 3%\nProteínas 15 g 20%\nGorduras totais 0 g 0%\nGorduras saturadas 0 g 0%\nSódio 75 mg 3%";
test("rótulo: lê o modelo novo pela coluna da porção e o antigo", () => {
  const n = leRotulo(NOVO); assert.deepEqual([n.porcao, n.kcal, n.carb, n.acucar, n.prot, n.gord, n.sat, n.sodio], [30, 147, 19, 8.4, 2, 6.9, 3.3, 63]); assert.ok(contaBate(n)); assert.deepEqual(altoEm(n), ["açúcar", "gordura saturada"]); assert.equal(boaProteina(n), false);
  const a = leRotulo(ANTIGO); assert.deepEqual([a.porcao, a.kcal, a.prot, a.sat, a.sodio, a.acucar], [170, 98, 15, 0, 75, null]); assert.deepEqual(altoEm(a), []); assert.ok(boaProteina(a)); assert.equal(leRotulo("nada aqui").kcal, 0); assert.equal(contaBate({ ...n, kcal: 747 }), false);
});
test("rótulo: cabe, cabe mas pouco, sai da dieta e quanto caberia", () => {
  const n = leRotulo(NOVO), a = leRotulo(ANTIGO); assert.equal(cabeHojeORotulo(a, 1, 600).nivel, "cabe"); assert.equal(cabeHojeORotulo(n, 1, 600).nivel, "pouco"); const s = cabeHojeORotulo(n, 3, 200); assert.equal(s.nivel, "sai"); assert.match(s.frase, /241 kcal.*Uma porção cabe/); assert.equal(cabeHojeORotulo(a, 1, null).nivel, "semmeta"); assert.equal(cabeHojeORotulo(n, 1, 0).nivel, "sai");
  assert.deepEqual(altoEm({ porcao: 200, liquido: true, acucar: 20, sat: null, sodio: 20 }), ["açúcar"]);
});
test("ovo não toma a semana", () => {
  for (let i = 1; i <= 20; i++) { const m = montaSemanas({ orcamento: 400, pessoas: 1, refeicoes: ["c", "m", "a", "l", "j"], semente: i * 977, proteico: true }, [{ dias: 7 }]); for (let d = 0; d < 7; d++) assert.ok(m.slots.filter((s) => s.dia === d).reduce((t, s) => t + (receitaDe(s.id).ing.ovo || 0), 0) <= 4); }
  const ovo = compraDetalhada(["pao-ovo"], {}).itens.find((x) => x.ing === "ovo"); assert.match(fraseDoUso(ovo), /^Usa \d+ ovos?, sobra \d+$/);
});
test("na feira a pessoa pega por unidade: o peso vira quantos são", () => { assert.equal(emUnidades("pepino", 0.5), "umas 2 unidades"); assert.equal(emUnidades("tomate", 1), "umas 8 unidades"); assert.equal(emUnidades("pepino", 0.25), "1 unidade"); assert.equal(emUnidades("moida", 1), ""); assert.deepEqual([0.5, 1, 1.5].map(emQuilos), ["500 g", "1 kg", "1,5 kg"]); });
test("as escolhas de marmita ficam guardadas e o que vier estragado não quebra", () => { const c = limpaCardapio({ lote: 1, cozinhaEm: 9 }); assert.equal(c.lote, true); assert.equal(c.cozinhaEm, 0); assert.equal(c.feitoLote, false); assert.equal(limpaCardapio({ cozinhaEm: 6 }).cozinhaEm, 6); });
