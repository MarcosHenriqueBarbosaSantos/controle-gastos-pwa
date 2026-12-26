import { test } from "node:test";
import assert from "node:assert/strict";
import * as T from "../js/treino.js";
import { limpaPerfil } from "../js/saude.js";
import { htmlArea } from "../js/areas.js";
const p = limpaPerfil({ sexo: "m", idade: 22, altura: 182, peso: 70, objetivo: "ganhar", local: "academia", nivel: "medio", dias: 4 });
test("montar só um dia: o foco pedido, sem repetir e trocando os exercícios que puder", () => {
  for (const [k, nome] of T.TIPOS_DE_DIA) { const d = T.montaDia(p, k), ids = d.ex.map((x) => x.id); assert.equal(d.foco, nome); assert.ok(ids.length >= 4); assert.equal(new Set(ids).size, ids.length); const o = T.montaDia(p, k, d.ex); assert.notDeepEqual(o.ex.map((x) => x.id), ids, k); }
  const casa = limpaPerfil({ ...p, local: "casa", equipos: [], dores: ["joelho", "ombro", "punho", "coluna"] }); assert.ok(T.montaDia(casa, "todo").ex.length > 0);
});
test("treino de outra pessoa: guarda separado e aguenta dado estragado", () => {
  assert.deepEqual(T.limpaOutros(null), []); assert.deepEqual(T.limpaOutros([{ id: "1" }, null, { nome: "x" }]), []);
  const [a] = T.limpaOutros([{ id: "1", nome: " Ana ", perfil: { peso: 62 }, plano: T.montaTreino(p) }]); assert.equal(a.nome, "Ana"); assert.equal(a.plano.dias.length, 4); assert.deepEqual(a.feitos, []);
});
test("o treino em texto tem os dias e os exercícios, sem peso nem idade", () => {
  const plano = T.montaTreino(p), t = T.textoDoTreino(plano, "Ana", () => "3 séries"); assert.match(t, /^Treino de Ana/); assert.match(t, /Segunda: /); assert.ok(!/70|22 anos/.test(t)); assert.equal((t.match(/3 séries/g) || []).length, plano.dias.reduce((n, d) => n + d.ex.length, 0));
});
test("a área mostra todas as funções de uma vez, e o filtro explica cada uma", () => {
  const g = [{ id: "a", nome: "A", itens: [["x", "1", "Xis", "explica"], ["y", "2", "Ípsilon", "70 kg", 1]] }], tudo = htmlArea({ titulo: "T", topo: "", grupos: g }), so = htmlArea({ titulo: "T", topo: "", grupos: g, filtro: "a" });
  assert.equal((tudo.match(/data-ar=/g) || []).length, 2); assert.ok(tudo.includes("<small>70 kg</small>") && !tudo.includes("<small>explica</small>")); assert.ok(so.includes("<small>explica</small>"));
});
