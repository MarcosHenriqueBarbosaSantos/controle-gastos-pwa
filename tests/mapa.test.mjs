import test from "node:test";
import assert from "node:assert/strict";
import { decodificaTrilha, codificaTrilha, distM, kmDaTrilha, paradasDaTrilha, tempoDoTurno, regioesDoTurno, ofertasPorHora, curtasOuLongas, ganhoPorHoraDoDia, celula, faixaHora } from "../js/mapa.js";

const ini = new Date(2026, 11, 2, 8, 0).getTime(), min = 60000;
// 8h00 sai da Barra da Tijuca, anda até a Tijuca e fica parado 28 min, depois volta
const pts = [
  { t: ini, lat: -23.00000, lng: -43.30000 },
  { t: ini + 2 * min, lat: -23.00500, lng: -43.29000 },
  { t: ini + 6 * min, lat: -23.01500, lng: -43.27000 },
  { t: ini + 10 * min, lat: -22.92000, lng: -43.23000 },
  { t: ini + 20 * min, lat: -22.92010, lng: -43.23010 },
  { t: ini + 38 * min, lat: -22.92020, lng: -43.23000 },
  { t: ini + 42 * min, lat: -22.95000, lng: -43.25000 },
];

test("trajeto vai e volta pela polilinha do app Android sem perder nada", () => {
  const txt = codificaTrilha(pts, ini), volta = decodificaTrilha(txt, ini);
  assert.equal(volta.length, pts.length);
  volta.forEach((p, i) => { assert.equal(p.t, pts[i].t); assert.ok(Math.abs(p.lat - pts[i].lat) < 1e-5); assert.ok(Math.abs(p.lng - pts[i].lng) < 1e-5); });
  assert.deepEqual(decodificaTrilha("", ini), []);
});
test("distância e km do trajeto; pulo impossível do GPS não conta", () => {
  assert.ok(Math.abs(distM({ lat: 0, lng: 0 }, { lat: 0, lng: 1 }) - 111195) < 50);
  const km = kmDaTrilha(pts);
  assert.ok(km > 15 && km < 30, `km ${km}`);
  assert.equal(kmDaTrilha([{ t: 0, lat: -23, lng: -46 }, { t: 10000, lat: -22, lng: -46 }]), 0);   // 111 km em 10 s
});
test("parada: 28 minutos no mesmo lugar; buraco de mais de 20 min não vira parada", () => {
  const p = paradasDaTrilha(pts);
  assert.equal(p.length, 1); assert.equal(p[0].min, 28); assert.equal(p[0].de, ini + 10 * min);
  const t = tempoDoTurno(pts, p);
  assert.equal(Math.round(t.ms / min), 42); assert.equal(t.pct, 67);
  assert.equal(paradasDaTrilha([{ t: 0, lat: -23, lng: -46 }, { t: 60 * min, lat: -23, lng: -46 }]).length, 0);
});
test("regiões: tempo, parado, ofertas, boas e a primeira boa depois de chegar", () => {
  const bz = { [celula(-23.0, -43.3)]: "Barra da Tijuca", [celula(-22.92, -43.23)]: "Tijuca" };
  const ofertas = [
    { t: ini + 15 * min, valor: 30, km: 10, lat: -22.9201, lng: -43.2301, nota: "otima" },
    { t: ini + 25 * min, valor: 12, km: 10, lat: -22.9202, lng: -43.2300, nota: "ruim" },
    { t: ini + 1 * min, valor: 15, km: 10, lat: -23.0, lng: -43.3, nota: "mediana" },
  ];
  const r = regioesDoTurno(pts, ofertas, bz, paradasDaTrilha(pts), (o) => o.nota);
  const tij = r.find((x) => x.nome === "Tijuca");
  assert.equal(r[0].nome, "Tijuca");
  assert.equal(tij.parado, 28); assert.equal(tij.ofertas, 2); assert.equal(tij.boas, 1); assert.equal(tij.porKm, 2.1); assert.equal(tij.primeiraBoa, 5);
  assert.ok(r.some((x) => x.nome === "Barra da Tijuca"));
});
test("ofertas por hora: melhor hora com mais boas, de dia ou de noite", () => {
  const h = (hora, nota) => ({ t: new Date(2026, 11, 2, hora, 10).getTime(), valor: 20, km: 10, nota });
  const r = ofertasPorHora([h(9, "otima"), h(9, "otima"), h(23, "otima"), h(14, "ruim")], (o) => o.nota);
  assert.equal(r.total, 4); assert.equal(r.melhor.h, 9); assert.equal(r.horas[23].boas, 1);
  assert.equal(ofertasPorHora([h(9, "otima")], (o) => o.nota).melhor, null);
  assert.equal(faixaHora(9), "9h às 10h"); assert.equal(faixaHora(23), "23h às 0h");
});
test("curtas x longas: quanto cada uma pagou por km", () => {
  const r = curtasOuLongas([{ km: 3, valor: 9 }, { km: 4, valor: 10 }, { km: 20, valor: 30 }, { km: 25, valor: 35 }, { km: 8, valor: 14 }]);
  assert.deepEqual(r.lista.map((x) => x.n), [2, 1, 2]);
  assert.equal(r.lista[0].porKm, 2.71); assert.equal(r.melhor.nome, "Curtas");
});
test("ganho por hora do dia: a jornada é espalhada pelas horas que rodou, sem as pausas", () => {
  const t1 = { ini: new Date(2026, 11, 1, 8, 0).getTime(), fim: new Date(2026, 11, 1, 10, 0).getTime(), pausado: 0, g: 100 };
  const t2 = { ini: new Date(2026, 11, 1, 20, 0).getTime(), fim: new Date(2026, 11, 1, 21, 0).getTime(), pausado: 0, g: 80 };
  const r = ganhoPorHoraDoDia([t1, t2], (t) => t.g);
  assert.equal(r.horas[8].porHora, 50); assert.equal(r.horas[9].porHora, 50); assert.equal(r.horas[20].porHora, 80);
  assert.equal(r.melhor.h, 20);
});
