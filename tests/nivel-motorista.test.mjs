// Nível e medalhas do motorista: pontos por dias rodados, metas batidas e km.
import test from "node:test";
import assert from "node:assert/strict";
import { trabalhoDoMotorista, nivelDoMotorista, medalhasDoMotorista, NIVEIS_MOTORISTA, saudeDoCarro } from "../js/motorista.js";

const turno = (dia, ganho = 200, km = 150, fim = true) => ({ id: dia + ganho, ini: new Date(`${dia}T08:00:00`).getTime(), fim: fim ? new Date(`${dia}T16:00:00`).getTime() : null, apps: ganho ? { uber: ganho } : {}, km });

test("trabalho: dias únicos com ganho ou km, km somados, metas sem repetir e a maior sequência", () => {
  const ts = [turno("2026-11-01"), turno("2026-11-01", 50, 20), turno("2026-11-02"), turno("2026-11-03"), turno("2026-11-05"), turno("2026-11-06", 0, 0), turno("2026-11-07", 100, 50, false)];
  const t = trabalhoDoMotorista(ts, ["2026-11-01", "2026-11-01", "2026-11-03"]);
  assert.equal(t.dias, 4);          // 01, 02, 03 e 05 (06 sem ganho nem km; 07 em aberto)
  assert.equal(t.km, 620);          // 150 × 4 + 20
  assert.equal(t.metas, 2);
  assert.equal(t.seq, 3);           // 01, 02 e 03
});

test("trabalho: a sequência atravessa a virada do mês", () => {
  assert.equal(trabalhoDoMotorista([turno("2026-10-30"), turno("2026-10-31"), turno("2026-11-01")]).seq, 3);
});

test("nível: começa na primeira marcha e sobe com os pontos", () => {
  const n0 = nivelDoMotorista([], []);
  assert.deepEqual([n0.n, n0.nome, n0.pontos, n0.falta, n0.barra], [1, "Primeira marcha", 0, 100, 0]);
  // 12 dias (120) + 5 metas (100) + 1.800 km (36) = 256 pontos
  const ts = Array.from({ length: 12 }, (_, i) => turno(`2026-11-${String(i + 1).padStart(2, "0")}`));
  const n = nivelDoMotorista(ts, ["2026-11-01", "2026-11-02", "2026-11-03", "2026-11-04", "2026-11-05"]);
  assert.deepEqual(n.partes, { dias: 120, metas: 100, km: 36 });
  assert.equal(n.pontos, 256); assert.equal(n.n, 2); assert.equal(n.nome, "Segunda marcha");
  assert.equal(n.proximo.nome, "Terceira marcha"); assert.equal(n.falta, 144); assert.equal(n.barra, 52);
});

test("nível: no último, nada falta e a barra fica cheia", () => {
  const ultimo = NIVEIS_MOTORISTA.at(-1);
  const ts = Array.from({ length: 1001 }, (_, i) => ({ id: "x" + i, ini: Date.UTC(2023, 0, 1) + i * 864e5, fim: Date.UTC(2023, 0, 1) + i * 864e5 + 3600000, apps: { uber: 10 }, km: 0 }));
  const n = nivelDoMotorista(ts, []);
  assert.equal(n.n, ultimo.n); assert.equal(n.proximo, null); assert.equal(n.falta, 0); assert.equal(n.barra, 100);
});

test("medalhas: mesmo formato das conquistas, com km em km e o carro em dia pela saúde do carro", () => {
  const ts = Array.from({ length: 7 }, (_, i) => turno(`2026-11-0${i + 1}`, 200, 160));
  const ok = saudeDoCarro(90000, { oleoKm: 88000, pecas: { pneus: { km: 80000 }, pastilhas: { km: 85000 } } });
  const m = medalhasDoMotorista(ts, ["2026-11-02"], ok), por = Object.fromEntries(m.map((x) => [x.id, x]));
  assert.ok(m.every((x) => x.id.startsWith("mot-") && x.titulo && x.texto && x.de > 0 && x.n <= x.de));
  assert.equal(por["mot-jornada1"].feita, true);
  assert.equal(por["mot-seq6"].feita, true);
  assert.equal(por["mot-meta1"].feita, true); assert.equal(por["mot-meta10"].n, 1);
  assert.equal(por["mot-km1k"].feita, true); assert.equal(por["mot-km1k"].unidade, "km"); assert.equal(por["mot-km10k"].n, 1120);
  assert.equal(por["mot-carro"].feita, true);
  const perto = saudeDoCarro(97500, { oleoKm: 88000, pecas: { pneus: { km: 80000 }, pastilhas: { km: 85000 } } });
  assert.equal(medalhasDoMotorista(ts, [], perto).find((x) => x.id === "mot-carro").feita, false);
  assert.equal(medalhasDoMotorista(ts, [], null).find((x) => x.id === "mot-carro").feita, false);
});
