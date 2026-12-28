import { test } from "node:test"; import assert from "node:assert/strict"; import fs from "node:fs";
import * as T from "../js/treino.js"; import * as SA from "../js/saude.js"; import { livro } from "../js/livro.js";
const P = (o) => SA.limpaPerfil({ idade: 28, peso: 72, altura: 175, sexo: "m", dias: 3, nivel: "novo", ...o });
test("quem começa e tem 60 minutos recebe um treino de pelo menos 40, sem passar da hora", () => {
  for (const local of ["casa", "academia"]) for (const objetivo of ["ganhar", "perder", "manter"]) for (const dias of [1, 2, 3]) { const p = P({ local, objetivo, dias, tempo: 60, equipos: ["halter"] }), t = T.montaTreino(p); for (const d of t.dias) { const m = T.minutosDo(d, t.descanso); assert.ok(m >= 40 && m <= 60, JSON.stringify([local, objetivo, dias, d.ex.length, m])); assert.equal(new Set(d.ex.map((x) => x.id)).size, d.ex.length); } }
});
test("mudar o objetivo mantém os exercícios, acerta séries e descanso, e respeita o que foi mexido à mão", () => {
  const de = P({ nivel: "medio", objetivo: "ganhar", local: "academia", tempo: 40 }), p = { ...de, objetivo: "perder" }, t = T.montaTreino(de); t.dias[0].ex[0].series = 7; t.dias[1].ex[0].min = 5;
  const n = T.mudaObjetivo(t, de, p); assert.equal(n.descanso, 60); assert.equal(n.dias[0].ex[0].series, 7); assert.equal(n.dias[1].ex[0].min, 5);
  assert.deepEqual([n.dias[2].ex[0].min, n.dias[2].ex[0].max], [T.volume(p).min, T.volume(p).max]);
  n.dias.forEach((d, i) => { assert.ok(d.ex.every((x) => t.dias[i].ex.some((y) => y.id === x.id))); if (i) assert.deepEqual(d.ex.map((x) => x.id), t.dias[i].ex.map((x) => x.id)); });
  assert.equal(T.mudaObjetivo(t, de, de), t); assert.equal(T.mudaObjetivo(null, de, p), null);
});
test("receita do livro é achada pelo nome, sem nome repetido", () => {
  const l = livro(); assert.equal(new Set(l.map((r) => r.nome)).size, l.length); assert.match(fs.readFileSync(new URL("../js/cardapio.js", import.meta.url), "utf8"), /peloNome: \(n\) => RECEITAS\.find.*livro\(\)\.find/);
});
test("a hora cheia de quem começa não repete barriga no mesmo dia", () => {
  for (const local of ["casa", "academia"]) for (const dias of [2, 3, 4]) for (const foco of ["geral", "gluteo", "pernas", "cima"]) for (const d of T.montaTreino(P({ local, dias, foco, tempo: 60, objetivo: "ganhar", equipos: ["halter", "elastico", "barra", "banco"] })).dias) assert.ok(d.ex.filter((x) => T.exercicio(x.id).g === "abdomen").length <= 1, `${local} ${dias} ${foco} ${d.ex.map((x) => x.id)}`);
});
