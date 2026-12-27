import test from "node:test";
import assert from "node:assert/strict";
import { custoDoVeiculo } from "../js/extras.js";
import { contaDoAlugado, proprioOuAlugado, reservaDoCarro } from "../js/motorista.js";
const base = { kmMes: 4000, consumoGas: 10, precoGas: 6, outrosMes: 0, ipvaAno: 1200, seguroAno: 2400, manutAno: 2400, parcela: 900, valor: 50000, desvalPct: 10 };
const alug = { ...base, posse: "alugado", aluguelSem: 600 };
const turno = (dia, ganho, km) => { const ini = new Date(`${dia}T09:00:00`).getTime(); return { id: dia + ganho, ini, fim: ini + 8 * 36e5, apps: { uber: ganho }, km }; };

test("alugado: entra o aluguel e o km que passa; IPVA, seguro, revisão, parcela e desvalorização saem", () => {
  const r = custoDoVeiculo(alug);
  assert.deepEqual(r.partes.map((p) => p.k), ["comb", "aluguel"]);
  assert.equal(r.total, 2400 + 2600);
  assert.equal(custoDoVeiculo({ ...alug, limiteSem: 600, kmExtra: 1 }).partes.find((p) => p.k === "passou").valor, 1400);
  assert.ok(!custoDoVeiculo({ ...alug, posse: "" }).partes.some((p) => p.k === "aluguel"), "o próprio não soma o aluguel");
  assert.equal(reservaDoCarro(alug, { hoje: "2026-11-12", turnos: [], lucroMes: 3000 }), null, "não pede para guardar para IPVA");
});
test("a semana: o aluguel é cobrado inteiro, e o que passa dele é da pessoa", () => {
  const um = contaDoAlugado(alug, [turno("2026-11-10", 500, 200)], "2026-11-12").agora;
  assert.equal(um.rodar, 120); assert.equal(um.falta, 220); assert.equal(um.pago, false); assert.equal(um.pct, 63);
  const dois = contaDoAlugado(alug, [turno("2026-11-10", 500, 200), turno("2026-11-11", 500, 200)], "2026-11-12").agora;
  assert.equal(dois.sobra, 160); assert.equal(dois.pago, true);
  const vivo = contaDoAlugado(alug, [turno("2026-11-10", 500, 200)], "2026-11-12", { ganho: 300, km: 0 }).agora;
  assert.equal(vivo.sobra, 80, "a jornada que está rodando já conta");
});
test("compensa: usa só semanas fechadas em que a pessoa rodou", () => {
  const t = [turno("2026-11-03", 1500, 500), turno("2026-10-27", 1300, 500)], r = contaDoAlugado(alug, t, "2026-11-12").antes;
  assert.equal(r.semanas, 2); assert.equal(r.sobra, 500); assert.equal(r.nivel, "sim"); assert.equal(r.porHora, 62.5);
  assert.equal(contaDoAlugado(alug, [turno("2026-11-03", 700, 500)], "2026-11-12").antes.nivel, "nao");
  assert.equal(contaDoAlugado(alug, [], "2026-11-12").antes, null);
  assert.equal(contaDoAlugado(base, t, "2026-11-12"), null, "carro próprio não tem esta conta");
});
test("alugado ou próprio: compara os dois lados sem misturar", () => {
  const r = proprioOuAlugado(alug);
  assert.equal(r.alugado, 5000); assert.equal(r.proprio, custoDoVeiculo(base).total); assert.equal(r.melhor, "proprio");
  assert.equal(proprioOuAlugado({ aluguelSem: 600, kmMes: 4000 }), null, "sem os números do próprio não compara");
});
test("alugado: o aluguel não derruba a nota da corrida, e a semana parada entra na média", async () => {
  const { custoTotalPorKm, resumoTurnos } = await import("../js/motorista.js"), { contaEhDoCarro } = await import("../js/calc.js");
  assert.equal(custoTotalPorKm(alug), 0.6, "só o combustível em cada km");
  assert.ok(custoTotalPorKm({ ...alug, posse: "" }) > 1, "no próprio, parcela e seguro seguem no km");
  assert.equal(resumoTurnos([turno("2026-11-03", 500, 100)], "2026-11-02", "2026-11-08", alug).lucro, 440);
  const r = contaDoAlugado(alug, [turno("2026-10-20", 1300, 500), turno("2026-11-03", 1300, 500)], "2026-11-12").antes;   // a semana de 26/10 ficou parada
  assert.equal(r.semanas, 3); assert.equal(r.sobra, 66.67);
  assert.equal(contaDoAlugado(alug, [turno("2026-11-06", 300, 100)], "2026-11-12").antes, null, "uma semana começada na sexta não julga o aluguel");
  assert.ok(contaEhDoCarro({ descricao: "Aluguel do carro" })); assert.ok(!contaEhDoCarro({ descricao: "Aluguel", categoria: "Moradia" }));
});
