// Caixinha: a fala "guardei 200 na caixinha da viagem" e as contas que ela usa (o guardado sai do "cabe por dia").
import test from "node:test";
import assert from "node:assert/strict";
import { entendeCaixinha } from "../js/voz.js";
import { RETIRADA, calcMes, livrePorDia, andamentoDaMeta, guardadoPorDestino } from "../js/calc.js";

const HOJE = "2026-11-14", NOMES = ["Reserva de emergência", "Viagem", "Troca de pneus", "IPVA"];

test("voz: guardar numa caixinha pelo nome", () => {
  assert.deepEqual(entendeCaixinha("guardei 200 na caixinha da viagem", NOMES, HOJE), { nome: "Viagem", valor: 200, retirada: false });
  assert.deepEqual(entendeCaixinha("Guardei R$ 50,50 na caixinha do IPVA", NOMES, HOJE), { nome: "IPVA", valor: 50.5, retirada: false });
  assert.deepEqual(entendeCaixinha("guardei duzentos reais na viagem", NOMES, HOJE), { nome: "Viagem", valor: 200, retirada: false });
});
test("voz: tirar da caixinha, e o dia dito vale", () => {
  assert.deepEqual(entendeCaixinha("tirei 80 da caixinha de troca de pneus", NOMES, HOJE), { nome: "Troca de pneus", valor: 80, retirada: true });
  assert.equal(entendeCaixinha("guardei 30 na viagem ontem", NOMES, HOJE).data, "2026-11-13");
});
test("voz: o nome pode vir pela primeira palavra, se só uma caixinha tem essa palavra", () => {
  assert.equal(entendeCaixinha("guardei 100 na reserva", NOMES, HOJE).nome, "Reserva de emergência");
  assert.equal(entendeCaixinha("guardei 100 na reserva", [...NOMES, "Reserva do carro"], HOJE), null);   // duas começam por "reserva": não adivinha
});
test("voz: sem caixinha, sem valor ou que não é guardar, devolve null", () => {
  assert.equal(entendeCaixinha("guardei 200", NOMES, HOJE), null);
  assert.equal(entendeCaixinha("guardei 200 na caixinha da festa", NOMES, HOJE), null);
  assert.equal(entendeCaixinha("guardei na caixinha da viagem", NOMES, HOJE), null);
  assert.equal(entendeCaixinha("gastei 200 na viagem", NOMES, HOJE), null);
});

const G = (data, valor, forma = "", destino = "Viagem") => ({ id: data + valor + forma, data, descricao: "", tipo: "Reserva", categoria: destino, forma, valor });
const st = (lanc = []) => ({ lancamentos: lanc, pagos: [], faturas: [], cartoes: [],
  fixos: [{ id: "r", tipo: "Receita", descricao: "Salário", categoria: "Salário", dia: 5, valor: 3000, forma: "", desde: "2026-01-01" }] });

test("o guardado sai do 'cabe por dia' e o que foi tirado volta, com a mesma conta de calc.js", () => {
  const sem = livrePorDia(calcMes(st(), "2026-11", HOJE)), com = livrePorDia(calcMes(st([G("2026-11-10", 270)]), "2026-11", HOJE));
  assert.equal(sem.restam, 17);   // 14 a 30 de novembro, contando hoje
  assert.equal(round(sem.valor - com.valor), 15.88);   // 270 / 17 dias
  const tirou = livrePorDia(calcMes(st([G("2026-11-10", 270), G("2026-11-12", 100, RETIRADA)]), "2026-11", HOJE));
  assert.equal(round(tirou.valor - com.valor), 5.88);   // 100 / 17 dias voltam
});
test("caixinha com prazo: quanto guardar por mês e por dia, e o saldo da caixinha", () => {
  const s = st([G("2026-11-10", 200)]), a = andamentoDaMeta(s, "Viagem", { valor: 1000, ate: "2027-03" }, HOJE);
  assert.deepEqual([a.guardado, a.falta, a.pct], [200, 800, 20]);
  assert.equal(a.porMes, 200);   // 1.000 menos o que foi guardado antes deste mês, em 5 meses (novembro a março)
  assert.equal(a.porDiaNec, 5.8);   // 800 em 138 dias, de 14/11 a 31/03
  assert.deepEqual(guardadoPorDestino(s, "2026-11"), [["Viagem", 200]]);
});
const round = (v) => Math.round(v * 100) / 100;
