import test from "node:test";
import assert from "node:assert/strict";
import { fatiasDoTurno, calculaFatias, fatiaTurnos } from "../js/dia.js";

const H = 36e5;
const t0 = new Date(2026, 10, 10, 20, 0).getTime();
// turno que cruza o corte das 04:00 (vira duas fatias), com ganho em dois apps e partes por dia
const cruza = () => ({ id: "a", ini: t0, fim: t0 + 9 * H, pausado: 0.5 * H, km: 180, comb: 40, kmPass: 120, viagens: 14, apps: { uber: 150, "99": 60 }, viagensApp: { uber: 9, "99": 5 }, partes: { uber: { "2026-11-10": 100, "2026-11-11": 50 } } });
const simples = () => ({ id: "b", ini: new Date(2026, 10, 12, 8, 0).getTime(), fim: new Date(2026, 10, 12, 14, 0).getTime(), km: 90, apps: { uber: 80 } });

test("com guarda, o resultado é idêntico ao da conta feita do zero", () => {
  for (const t of [cruza(), simples(), { id: "c", ini: t0, fim: null, apps: {} }]) {
    assert.deepEqual(fatiasDoTurno(t), calculaFatias(t));
    assert.deepEqual(fatiasDoTurno(t), calculaFatias(t));   // segunda chamada vem do guardado
  }
});
test("o mesmo turno devolve a mesma lista (feito uma vez só)", () => {
  const t = cruza(); assert.equal(fatiasDoTurno(t), fatiasDoTurno(t));
  assert.ok(fatiasDoTurno(t).length >= 2);
});
test("turno de um dia só volta como ele mesmo", () => { const t = simples(); assert.equal(fatiasDoTurno(t)[0], t); });
test("editar (objeto novo) refaz a conta", () => {
  const t = cruza(), antes = fatiasDoTurno(t);
  const t2 = { ...t, km: 200 }; const depois = fatiasDoTurno(t2);
  assert.deepEqual(depois, calculaFatias(t2));
  assert.notDeepEqual(depois.map((f) => f.km), antes.map((f) => f.km));
});
test("mudar o mesmo objeto por dentro também não devolve conta velha", () => {
  const t = cruza(); fatiasDoTurno(t);
  t.apps = { uber: 300 }; t.partes = undefined; t.km = 50;
  assert.deepEqual(fatiasDoTurno(t), calculaFatias(t));
  t.fim = t.fim + 2 * H;
  assert.deepEqual(fatiasDoTurno(t), calculaFatias(t));
});
test("a lista inteira (fatiaTurnos) soma o mesmo com e sem guarda", () => {
  const lista = Array.from({ length: 50 }, (_, i) => ({ ...cruza(), id: "x" + i, ini: t0 + i * 24 * H, fim: t0 + i * 24 * H + 9 * H }));
  const soma = (l, k) => Math.round(l.reduce((s, f) => s + (f[k] || 0), 0) * 100) / 100;
  fatiaTurnos(lista); // aquece
  const com = fatiaTurnos(lista), sem = lista.flatMap(calculaFatias);
  assert.deepEqual(com, sem);
  for (const k of ["km", "comb", "kmPass", "viagens"]) assert.equal(soma(com, k), soma(sem, k));
});
