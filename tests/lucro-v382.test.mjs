// v382: o lucro do dia é uma conta só (jornada rodando, dia fechado e aba Ganhos dão o mesmo número).
import test from "node:test";
import assert from "node:assert/strict";
import { lucroComCusto, resumoTurnos, custoTotalPorKm } from "../js/motorista.js";

const veic = { kmMes: 4000, consumo: 12, precoLitro: 6, seguroAno: 2400, ipvaAno: 1200, parcela: 0, manutKm: 0.1 };
const turno = { id: "t1", ini: Date.parse("2026-11-14T10:00:00"), fim: Date.parse("2026-11-14T11:10:00"), apps: { Uber: 85.5, "99": 42.3 }, km: 148, comb: 109.6 };

test("com o carro preenchido e km, o custo é km x custo por km", () => {
  const porKm = custoTotalPorKm(veic); assert.ok(porKm > 0);
  const r = lucroComCusto({ ganho: 127.8, km: 148, gastos: 109.6, veic });
  assert.equal(r.comCarro, true);
  assert.equal(r.custo, Math.round(148 * porKm * 100) / 100);
  assert.equal(r.lucro, Math.round((127.8 - r.custo) * 100) / 100);
});

test("sem km ou sem carro, o custo é o que foi lançado", () => {
  assert.deepEqual(lucroComCusto({ ganho: 100, km: 0, gastos: 30, veic }), { custo: 30, lucro: 70, comCarro: false });
  assert.deepEqual(lucroComCusto({ ganho: 100, km: 50, gastos: 30, veic: {} }), { custo: 30, lucro: 70, comCarro: false });
});

test("jornada rodando e jornada encerrada dão o mesmo lucro", () => {
  const vivo = lucroComCusto({ ganho: 127.8, km: 148, gastos: 109.6, veic });
  const fechado = resumoTurnos([turno], "2026-11-14", "2026-11-14", veic);
  assert.equal(fechado.lucro, vivo.lucro);
  assert.equal(fechado.custo, vivo.custo);
});
