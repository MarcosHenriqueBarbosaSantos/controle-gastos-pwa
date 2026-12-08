// Painel do topo da Jornada (Hoje, Semana, Mês) e o custo das contas por dia de trabalho.
import test from "node:test";
import assert from "node:assert/strict";
import { painelDoPeriodo, custoPorDiaDeTrabalho, resumoTurnos, barrasDoPeriodo, PERIODOS_DO_PAINEL } from "../js/motorista.js";

// 14/11/2026 é um sábado: a semana vai de 09/11 a 15/11.
const HOJE = "2026-11-14";
const turno = (dia, ganho, km = 100, comb = 0) => ({ id: dia, ini: new Date(`${dia}T08:00:00`).getTime(), fim: new Date(`${dia}T16:00:00`).getTime(), apps: { uber: ganho }, km, comb, viagens: 10 });
const turnos = [turno("2026-10-30", 500), turno("2026-11-02", 200), turno("2026-11-10", 300), turno("2026-11-13", 250.5), turno("2026-11-14", 100)];
const veic = { kmMes: 4000, consumo: 10, precoLitro: 5 };

test("painel: hoje, semana e mês somam só os ganhos do período", () => {
  assert.equal(painelDoPeriodo(turnos, "dia", HOJE, {}).faturamento, 100);
  assert.equal(painelDoPeriodo(turnos, "semana", HOJE, {}).faturamento, 650.5);
  assert.equal(painelDoPeriodo(turnos, "mes", HOJE, {}).faturamento, 850.5);
  assert.equal(painelDoPeriodo(turnos, "qualquer", HOJE, {}).per, "dia");   // período desconhecido vira Hoje
  assert.deepEqual(PERIODOS_DO_PAINEL.map(([k]) => k), ["dia", "semana", "mes"]);
});

test("painel: lucro = faturamento − custo do carro, igual ao cartão Nesta semana", () => {
  const p = painelDoPeriodo(turnos, "semana", HOJE, veic), r = resumoTurnos(turnos, "2026-11-09", "2026-11-15", veic);
  assert.equal(p.lucro, r.lucro);
  assert.equal(p.custo, r.custo);
  assert.equal(Math.round((p.faturamento - p.custo) * 100) / 100, p.lucro);
  const barras = barrasDoPeriodo(turnos, "semana", HOJE, veic), soma = Math.round(barras.reduce((t, b) => t + b.ganho, 0) * 100) / 100;
  assert.equal(p.faturamento, soma);   // o mesmo total das barras da semana
});

test("painel: sem carro preenchido, o custo é o combustível informado; sem jornada, tudo zero", () => {
  const p = painelDoPeriodo([turno("2026-11-14", 200, 80, 45)], "dia", HOJE, {});
  assert.deepEqual([p.faturamento, p.custo, p.lucro, p.comCarro], [200, 45, 155, false]);
  const v = painelDoPeriodo([], "mes", HOJE, veic);
  assert.deepEqual([v.faturamento, v.custo, v.lucro, v.n, v.porHora, v.porKm], [0, 0, 0, 0, null, null]);
});

test("custo das contas por dia de trabalho: contas do mês ÷ dias que a pessoa roda", () => {
  assert.deepEqual(custoPorDiaDeTrabalho({ contasMes: 3150, diasNoMes: 30, diasSemana: 6 }), { total: 3150, dias: 26, porDia: 121.15 });
  assert.equal(custoPorDiaDeTrabalho({ contasMes: 3000, diasNoMes: 30, diasSemana: 7 }).porDia, 100);
  assert.equal(custoPorDiaDeTrabalho({ contasMes: 0 }).porDia, 0);
  assert.equal(custoPorDiaDeTrabalho({ contasMes: -5 }).total, 0);
});
