import test from "node:test";
import assert from "node:assert/strict";
import { contadoNoDia, passoGanhoDeAntes, ganhoDeAntes, turnoDeAntes, encerramentoAuto, reabrirJornada, resumoTurnos, ganhoPorApp, ganhosDaBolha, fimInformado } from "../js/motorista.js";

const HJ = "2026-11-14", T0 = new Date("2026-11-14T08:00:00").getTime();
const turno = (o) => ({ id: "t", fim: T0 + 3600000, ini: T0, pausado: 0, apps: {}, ...o });

test("contado do dia: soma os turnos de hoje e conta o que está só lido (turno sem ganho lançado)", () => {
  const ts = [turno({ id: "a", apps: { uber: 100 } }), turno({ id: "b", semGanho: true, parcialApps: { uber: 50, 99: 20 } }), turno({ id: "c", ini: T0 - 864e5, fim: T0 - 864e5 + 1, apps: { uber: 999 } })];
  assert.deepEqual(contadoNoDia(ts, HJ), { uber: 150, 99: 20 });
  assert.deepEqual(contadoNoDia(ts, HJ, { semId: "b" }), { uber: 100 });
});
test("sem nada hoje: bolinha preenche; sem bolinha, vazio", () => {
  assert.deepEqual(passoGanhoDeAntes({ turnos: [], hoje: HJ, lido: { uber: 223.48, 99: 27.04 } }), { contado: {}, totalContado: 0, campos: { uber: 223.48, 99: 27.04 }, origem: "bolinha" });
  assert.equal(passoGanhoDeAntes({ turnos: [], hoje: HJ }).origem, "vazio");
});
test("com jornada de hoje: mostra o que o app já contou, e a bolinha só soma se leu mais", () => {
  const ts = [turno({ apps: { uber: 100 } })];
  assert.equal(passoGanhoDeAntes({ turnos: ts, hoje: HJ }).origem, "contado");
  assert.deepEqual(passoGanhoDeAntes({ turnos: ts, hoje: HJ, lido: { uber: 100 } }).campos, { uber: 100 });
  assert.deepEqual(passoGanhoDeAntes({ turnos: ts, hoje: HJ, lido: { uber: 130, 99: 10 } }).campos, { uber: 130, 99: 10 });
});
test("ganho de antes é só a diferença: não conta duas vezes", () => {
  assert.deepEqual(ganhoDeAntes({ uber: 130, 99: 10 }, { uber: 100 }), { apps: { uber: 30, 99: 10 }, total: 40, abaixo: [] });
  assert.deepEqual(ganhoDeAntes({ uber: 100 }, { uber: 100 }), { apps: {}, total: 0, abaixo: [] });
  assert.deepEqual(ganhoDeAntes({ uber: 80, 99: 0 }, { uber: 100, 99: 5 }), { apps: {}, total: 0, abaixo: ["uber"] });
  assert.equal(ganhoDeAntes({ uber: 30000 }, {}).total, 0);
});
test("o turno de antes conta no dia, na semana e no mês, mas não nas horas nem no valor por hora", () => {
  const ini = new Date("2026-11-14T10:00:00").getTime(), t = turnoDeAntes({ id: "x", apps: { uber: 120, 99: 30 }, ini });
  assert.equal(t.fim, t.ini); assert.ok(t.ini < ini);
  const jornada = { id: "j", ini, fim: ini + 2 * 3600000, pausado: 0, apps: { uber: 60 }, viagensApp: {}, km: 0, comb: 0 };
  const dia = resumoTurnos([t, jornada], HJ, HJ), mes = resumoTurnos([t, jornada], "2026-11-01", "2026-11-30");
  assert.equal(dia.ganho, 210); assert.equal(mes.ganho, 210);
  assert.equal(dia.ms, 2 * 3600000);
  assert.equal(dia.ganhoPorHora, 30);   // só os R$ 60 rodados na jornada: o dinheiro de antes não infla o valor da hora
  assert.equal(ganhoPorApp([t, jornada], HJ, HJ).find((x) => x.app === "uber").ganho, 180);
});
test("bolinha depois do início: o dinheiro de antes conta como já lançado hoje (sem somar de novo)", () => {
  const ini = new Date("2026-11-14T10:00:00").getTime(), t = turnoDeAntes({ id: "x", apps: { uber: 120 }, ini });
  const jaHoje = contadoNoDia([t], HJ, { antesDe: ini + 1 });
  assert.deepEqual(ganhosDaBolha("Uber:150", jaHoje).apps, { uber: 30 });   // a tela mostra R$ 150 hoje: 120 de antes + 30 da jornada
  assert.equal(ganhosDaBolha("Uber:120", jaHoje), null);
});
test("jornada fechada por erro e reiniciada: o que está só lido nela não volta a ser somado", () => {
  const fechada = turno({ id: "f", semGanho: true, bolha: true, parcialApps: { uber: 90 } });
  const p = passoGanhoDeAntes({ turnos: [fechada], hoje: HJ, lido: { uber: 120 } });
  assert.equal(p.campos.uber, 120);
  assert.deepEqual(ganhoDeAntes(p.campos, p.contado).apps, { uber: 30 });   // 90 ficam com o turno fechado; só entram os 30 novos
});
test("encerrar sozinho: só com auto=1, jornada rodando e fim válido", () => {
  const agora = new Date("2026-11-14T20:00:00").getTime(), ativo = { ini: agora - 6 * 3600000 }, fimj = String(agora - 30 * 60000);
  const r = encerramentoAuto({ ativo, fimj, auto: "1", agora });
  assert.equal(r.fim, agora - 30 * 60000); assert.equal(r.hora, "19:30"); assert.equal(r.texto, "Jornada encerrada às 19:30");
  assert.equal(encerramentoAuto({ ativo, fimj, auto: "0", agora }), null);
  assert.equal(encerramentoAuto({ ativo, fimj, agora }), null);
  assert.equal(encerramentoAuto({ ativo: null, fimj, auto: "1", agora }), null);
  assert.equal(encerramentoAuto({ ativo, fimj: "1", auto: "1", agora }), null);
  assert.equal(encerramentoAuto({ ativo, fimj: String(agora + 5000), auto: "1", agora }), null);
  assert.equal(encerramentoAuto({ ativo, fimj: "abc", auto: "1", agora }), null);
  assert.equal(r.fim, fimInformado(fimj, ativo.ini, agora));
  assert.match(encerramentoAuto({ ativo, fimj: String(agora - 20 * 3600000), auto: "1", agora: agora + 1 }) ?.texto ?? "ontem", /ontem|em \d\d\/\d\d/);
});
test("desfazer: a jornada volta como estava, com pausa e ganhos, e o turno some", () => {
  const ativo = { ini: 1000, pausado: 5000, pausaIni: 9000, parcial: 80, parcialApps: { uber: 80 }, antes: ["a"] };
  const mot = { ativo: null, turnos: [{ id: "velho" }, { id: "novo" }] };
  const r = reabrirJornada(mot, "novo", ativo);
  assert.deepEqual(r.ativo, ativo); assert.deepEqual(r.turnos, [{ id: "velho" }]);
  assert.equal(reabrirJornada({ ...mot, ativo: { ini: 5 } }, "novo", ativo), null);   // já começou outra
  assert.equal(reabrirJornada(mot, "nao-existe", ativo), null);
});
