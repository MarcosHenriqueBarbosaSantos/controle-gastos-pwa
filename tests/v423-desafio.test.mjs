import test from "node:test";
import assert from "node:assert/strict";
import { DESAFIOS, desafioDoDia, marcaDesafio, trocaDesafio } from "../js/desafio-dia.js";
test("desafio do dia: muda todo dia, e em 12 dias passa por todos", () => {
  const v = new Set(); for (let i = 1; i <= 12; i++) v.add(desafioDoDia({}, `2027-01-${String(i).padStart(2, "0")}`).id); assert.equal(v.size, DESAFIOS.length);
});
test("sequência: hoje em aberto não quebra, um dia perdido quebra, e a virada do ano conta", () => {
  let e = {}; for (const d of ["2026-12-30", "2026-12-31", "2027-01-01"]) e = marcaDesafio(e, d);
  assert.deepEqual([desafioDoDia(e, "2027-01-01").seguidos, desafioDoDia(e, "2027-01-02").seguidos, desafioDoDia(e, "2027-01-03").seguidos], [3, 3, 0]); assert.equal(desafioDoDia(e, "2027-01-01").feito, true);
  assert.equal(marcaDesafio(e, "2027-01-01").dias.length, 3);
});
test("Outro troca só hoje e passa por todos; dado estragado não quebra", () => {
  let e = {}; const v = new Set(); for (let i = 0; i < 12; i++) { v.add(desafioDoDia(e, "2027-01-01").id); e = trocaDesafio(e, "2027-01-01"); } assert.equal(v.size, 12);
  assert.equal(desafioDoDia(e, "2027-01-02").id, desafioDoDia({}, "2027-01-02").id); assert.equal(desafioDoDia({ dias: "x", pula: 3 }, "2027-01-01").seguidos, 0);
});
