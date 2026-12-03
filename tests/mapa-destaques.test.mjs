import test from "node:test";
import assert from "node:assert/strict";
import { destaquesDoTurno, paradasComOfertas } from "../js/mapa.js";

test("destaques do turno: mais ofertas, mais boas, boa mais rápida, melhor e pior por km", () => {
  const d = destaquesDoTurno([
    { nome: "Tijuca", ofertas: 9, boas: 2, primeiraBoa: 20, porKm: 1.8 },
    { nome: "Maracanã", ofertas: 4, boas: 3, primeiraBoa: 7, porKm: 2.4 },
    { nome: "Área sem nome", ofertas: 20, boas: 9, primeiraBoa: 1, porKm: 9 },
    { nome: "Lapa", ofertas: 1, boas: 0, primeiraBoa: null, porKm: 5 },
  ]);
  const por = Object.fromEntries(d.map((x) => [x.k, x]));
  assert.equal(por.mais.nome, "Tijuca");
  assert.equal(por.boas.nome, "Maracanã");
  assert.equal(por.rapida.texto, "boa em 7 min");
  assert.equal(por.melhor.nome, "Maracanã");
  assert.equal(por.pior.nome, "Tijuca");
  assert.deepEqual(destaquesDoTurno([]), []);
});

test("paradas mais longas com as ofertas de quando estava parado", () => {
  const p = paradasComOfertas([{ de: 0, ate: 40 * 60000, min: 40 }, { de: 50 * 60000, ate: 55 * 60000, min: 5 }],
    [{ t: 5 * 60000, n: "ruim" }, { t: 12 * 60000, n: "otima" }, { t: 52 * 60000, n: "otima" }], (o) => o.n, 1);
  assert.equal(p.length, 1);
  assert.equal(p[0].ofertas.length, 2);
  assert.equal(p[0].primeiraBoa, 12);
});
