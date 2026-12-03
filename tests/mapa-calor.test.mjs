import test from "node:test";
import assert from "node:assert/strict";
import { calorDasOfertas } from "../js/mapa.js";

const nota = (o) => o.n;
test("junta as ofertas do mesmo quadrado e diz se ali foi bom ou ruim", () => {
  const of = [
    { lat: -23.5501, lng: -46.6331, n: "otima" }, { lat: -23.5512, lng: -46.6329, n: "otima" }, { lat: -23.5498, lng: -46.6335, n: "ruim" },
    { lat: -23.6201, lng: -46.7001, n: "ruim" }, { lat: -23.6199, lng: -46.7003, n: "ruim" },
    { lat: -23.70, lng: -46.80, n: "mediana" }, { valor: 10 },
  ];
  const c = calorDasOfertas(of, nota);
  assert.equal(c.length, 3);
  assert.deepEqual([c[0].n, c[0].boas, c[0].nivel], [3, 2, "boa"]);
  assert.equal(c.find((x) => x.n === 2).nivel, "ruim");
  assert.equal(c.find((x) => x.n === 1).nivel, "media");
  assert.equal(c[0].lat, -23.55); assert.equal(c[0].lng, -46.63);
});
test("sem coordenadas, não há quadrado", () => assert.deepEqual(calorDasOfertas([{ valor: 9 }], nota), []));
