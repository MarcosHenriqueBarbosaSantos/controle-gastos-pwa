// Metas do motorista: dia, semana, mês e ano, com o que já foi feito e o que falta.
// Regra da meta calculada (sem meta escolhida): o que já fez no período até ontem + meta do dia × dias de trabalho que faltam.
import test from "node:test";
import assert from "node:assert/strict";
import { metasDoMotorista, anotaMetaBatida, diasDeTrabalho } from "../js/motorista.js";

// 14/11/2026 é um sábado: a semana vai de segunda 09/11 a domingo 15/11.
const HOJE = "2026-11-14";
const turno = (dia, ganho, km = 100) => ({ id: dia, ini: new Date(`${dia}T08:00:00`).getTime(), fim: new Date(`${dia}T16:00:00`).getTime(), apps: { uber: ganho }, km });
const turnos = [turno("2026-10-30", 500), turno("2026-11-02", 200), turno("2026-11-10", 300), turno("2026-11-13", 250), turno("2026-11-14", 100)];

test("dias de trabalho: os dias corridos que faltam, na proporção dos dias que a pessoa roda", () => {
  assert.equal(diasDeTrabalho(2, 6), 2);     // sábado e domingo
  assert.equal(diasDeTrabalho(17, 6), 15);   // de 14 a 30/11
  assert.equal(diasDeTrabalho(48, 6), 42);   // de 14/11 a 31/12
  assert.equal(diasDeTrabalho(1, 5), 1);
});

test("feito: o dia, a semana (seg a dom), o mês e o ano contam só os ganhos do período", () => {
  const r = metasDoMotorista({ turnos, hoje: HOJE, metaDia: 250, diasSemana: 6 });
  assert.deepEqual([r.dia.feito, r.semana.feito, r.mes.feito, r.ano.feito], [100, 650, 850, 1350]);
  assert.deepEqual([r.semana.antes, r.mes.antes, r.ano.antes], [550, 750, 1250]);
  assert.deepEqual([r.dia.meta, r.dia.falta, r.dia.pct, r.dia.bateu], [250, 150, 40, false]);
});

test("sem metas próprias: o que já fez + a meta do dia × os dias de trabalho que faltam", () => {
  const r = metasDoMotorista({ turnos, hoje: HOJE, metaDia: 250, diasSemana: 6 });
  assert.equal(r.semana.meta, 1050);    // 550 + 250 × 2
  assert.equal(r.mes.meta, 4500);       // 750 + 250 × 15
  assert.equal(r.ano.meta, 11750);      // 1.250 + 250 × 42
  assert.ok(!r.semana.propria && !r.mes.propria && !r.ano.propria);
  // no começo do dia (nada feito hoje), o que falta por dia é exatamente a meta do dia
  const cedo = metasDoMotorista({ turnos: turnos.slice(0, 4), hoje: HOJE, metaDia: 250, diasSemana: 6 });
  assert.equal(cedo.semana.porDia, 250); assert.equal(cedo.mes.porDia, 250); assert.equal(cedo.ano.porDia, 250);
});

test("batendo a meta do dia todo dia, o que falta na semana é a meta do dia nos dias que sobram", () => {
  const sem = ["2026-11-09", "2026-11-10", "2026-11-11", "2026-11-12", "2026-11-13", "2026-11-14"].map((d) => turno(d, 250));
  const r = metasDoMotorista({ turnos: sem, hoje: "2026-11-14", metaDia: 250, diasSemana: 6 });
  assert.equal(r.dia.bateu, true);
  assert.equal(r.semana.feito, 1500); assert.equal(r.semana.meta, 1750); assert.equal(r.semana.falta, 250);   // falta o domingo (6 dias por semana em 2 dias corridos dá 2 dias, como na meta do dia)
  assert.equal(r.semana.diasFaltam, 2); assert.equal(r.semana.porDia, 125);
});

test("a jornada aberta (parcial) conta hoje em todos os períodos", () => {
  const r = metasDoMotorista({ turnos, hoje: HOJE, metaDia: 250, parcial: 180 });
  assert.equal(r.dia.feito, 280); assert.equal(r.dia.bateu, true); assert.equal(r.dia.barra, 100); assert.equal(r.dia.pct, 112);
  assert.equal(r.semana.feito, 830); assert.equal(r.ano.feito, 1530);
});

test("metas próprias valem no lugar das calculadas", () => {
  const r = metasDoMotorista({ turnos, hoje: HOJE, metaDia: 300, metaDiaPropria: true, proprias: { semana: 1250, mes: 7000 } });
  assert.deepEqual([r.dia.meta, r.dia.propria], [300, true]);
  assert.deepEqual([r.semana.meta, r.semana.propria, r.semana.falta, r.semana.diasFaltam, r.semana.porDia], [1250, true, 600, 2, 300]);
  assert.equal(r.mes.meta, 7000);
  assert.deepEqual([r.ano.meta, r.ano.propria], [13850, false]);   // 1.250 + 300 × 42
  assert.equal(metasDoMotorista({ turnos, hoje: HOJE, metaDia: 300, proprias: { ano: 90000 } }).ano.meta, 90000);
});

test("sem meta do dia (contas cobertas) e sem metas próprias: nada a cumprir", () => {
  const r = metasDoMotorista({ turnos, hoje: HOJE, metaDia: 0 });
  for (const k of ["dia", "semana", "mes", "ano"]) { assert.equal(r[k].meta, 0); assert.equal(r[k].pct, null); assert.equal(r[k].bateu, false); assert.equal(r[k].propria, false); }
  assert.equal(r.semana.feito, 650);
});

test("primeiro dia da semana e do mês: nada antes de hoje", () => {
  const r = metasDoMotorista({ turnos, hoje: "2026-11-01", metaDia: 200, diasSemana: 7 });
  assert.equal(r.mes.antes, 0); assert.equal(r.mes.meta, 6000);   // 200 × 30 dias
});

test("meta batida é anotada uma vez por dia e só com meta de verdade", () => {
  let l = anotaMetaBatida([], HOJE, 260, 250);
  assert.deepEqual(l, [HOJE]);
  assert.equal(anotaMetaBatida(l, HOJE, 300, 250), l);           // já anotado: mesma lista
  assert.deepEqual(anotaMetaBatida([], HOJE, 200, 250), []);     // não bateu
  assert.deepEqual(anotaMetaBatida([], HOJE, 200, 0), []);       // sem meta
  l = anotaMetaBatida(["2026-11-20"], HOJE, 250, 250);
  assert.deepEqual(l, [HOJE, "2026-11-20"]);
});
