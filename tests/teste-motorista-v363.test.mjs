import test from "node:test";
import assert from "node:assert/strict";
import { feitoNoDia, ganhoDaJornadaPeloTotal, totalDoDiaPorApp, fraseDoCorte, fimProvavel, turnoDaJornada, diaPedeHoras, ritmoAoVivo, resumoTurnos, contadoNoDia, POR_HORA_BRUTO, POR_HORA_LIVRE, MIN_PARADA_PARA_PERGUNTAR } from "../js/motorista.js";
import { fatiasDoTurno } from "../js/dia.js";

const H = 3600000, D = (d, h, m = 0) => new Date(2026, 10, d, h, m, 0).getTime();

test("item 6: o feito hoje soma o que já está nos turnos com o que foi lançado na jornada que roda", () => {
  assert.equal(feitoNoDia(0, 125), 125);
  assert.equal(feitoNoDia(220, 12.5), 232.5);
  assert.equal(feitoNoDia(null, undefined), 0);
  assert.equal(feitoNoDia(-5, -3), 0);
});

test("itens 1 e 2: o campo é o total do dia do app; o da jornada é só a diferença", () => {
  // primeira jornada do dia: nada salvo, o total digitado é todo dela
  const a = ganhoDaJornadaPeloTotal({ uber: 21.5 }, {});
  assert.deepEqual(a.apps, { uber: 21.5 }); assert.equal(a.total, 21.5); assert.equal(a.jaSalvo, 0); assert.deepEqual(a.abaixo, []);
  // segunda jornada: já há R$ 220 salvos no Uber e o app mostra R$ 270. Antes o app guardava 270 e o dia virava 490.
  const b = ganhoDaJornadaPeloTotal({ uber: 270 }, { uber: 220 });
  assert.deepEqual(b.apps, { uber: 50 }); assert.equal(b.total, 50); assert.equal(b.totalDoDia, 270); assert.equal(b.jaSalvo, 220);
  // um app novo no dia entra inteiro; o outro não muda
  const c = ganhoDaJornadaPeloTotal({ uber: 220, 99: 40 }, { uber: 220 });
  assert.deepEqual(c.apps, { 99: 40 }); assert.equal(c.total, 40);
  // digitou menos do que já está salvo: não inventa ganho negativo e avisa qual app
  const d = ganhoDaJornadaPeloTotal({ uber: 180 }, { uber: 220 });
  assert.deepEqual(d.apps, {}); assert.equal(d.total, 0); assert.deepEqual(d.abaixo, ["uber"]);
});

test("itens 1 e 2: o campo volta com o total do dia (o da jornada mais o que já estava salvo)", () => {
  assert.deepEqual(totalDoDiaPorApp({ uber: 50 }, { uber: 220 }), { uber: 270 });
  assert.deepEqual(totalDoDiaPorApp({ uber: 12 }, {}), { uber: 12 });
  assert.deepEqual(totalDoDiaPorApp({ 99: 30 }, { uber: 220 }), { 99: 30 });
  // ida e volta: o que a pessoa vê no campo, digitado de novo, dá o mesmo ganho da jornada
  const campo = totalDoDiaPorApp({ uber: 50, 99: 10 }, { uber: 220, 99: 5 });
  assert.deepEqual(ganhoDaJornadaPeloTotal(campo, { uber: 220, 99: 5 }).apps, { uber: 50, 99: 10 });
});

test("itens 1 e 2: o que já está salvo no dia vem das jornadas encerradas e do dinheiro de antes, por app", () => {
  const t1 = { id: "a", ini: D(14, 6), fim: D(14, 10), apps: { uber: 220 } }, antes = { id: "b", deAntes: true, manual: true, ini: D(14, 14), fim: D(14, 14), apps: { 99: 30 } };
  assert.deepEqual(contadoNoDia([t1, antes], D(14, 16)), { uber: 220, 99: 30 });
  assert.deepEqual(contadoNoDia([t1, antes], D(14, 16), { antesDe: D(14, 12) }), { uber: 220 });
});

test("item 7: jornada 22:00 às 03:00 com Uber 130 e 99 90 fica em dois dias pelo corte de cada app (desenho previsto), e a frase explica", () => {
  const t = { id: "x", ini: D(14, 22), fim: D(15, 3), pausado: 0, apps: { uber: 130, 99: 90 }, viagensApp: {}, gastos: {}, viagens: 0, km: 0, comb: 0 };
  const fatias = fatiasDoTurno(t);
  assert.equal(fatias.length, 2);
  const por = Object.fromEntries(fatias.map((f) => [f._dia, f.apps]));
  assert.deepEqual(por["2026-11-14"], { uber: 130 }); assert.deepEqual(por["2026-11-15"], { 99: 90 });
  // as 5 horas ficam todas no dia 14 (o corte das horas é o do Uber, 04:00)
  const dia14 = resumoTurnos([t], "2026-11-14", "2026-11-14", {}), dia15 = resumoTurnos([t], "2026-11-15", "2026-11-15", {});
  assert.equal(dia14.ganho, 130); assert.equal(dia15.ganho, 90);
  assert.equal(dia14.ms, 5 * H);
  assert.equal(fraseDoCorte(t), "Parte desta jornada é do dia 14 e parte do 15: o Uber vira o dia às 04:00 e o 99 e o inDrive à meia-noite.");
});

test("item 7: só Uber (R$ 220, 22:00 às 03:00) fica inteira no dia 14, sem frase, e o por hora fecha (R$ 44,00)", () => {
  const t = { id: "y", ini: D(14, 22), fim: D(15, 3), pausado: 0, apps: { uber: 220 }, viagensApp: {}, gastos: {}, viagens: 0, km: 0, comb: 0 };
  assert.equal(fatiasDoTurno(t).length, 1);
  assert.equal(fraseDoCorte(t), "");
  const r = resumoTurnos([t], "2026-11-14", "2026-11-14", {});
  assert.equal(r.ganho, 220); assert.equal(r.ganhoPorHora, 44);
  assert.equal(fraseDoCorte({ ini: D(14, 8), fim: D(14, 12), apps: { uber: 50 } }), "");
  assert.equal(fraseDoCorte(null), "");
});

test("item 8: o fim provável é a hora do último ganho ou km anotado, e só aparece se faz mais de 30 minutos", () => {
  const ini = D(14, 6), agora = D(14, 20, 30);
  assert.equal(fimProvavel({ ini }, agora), null);   // nunca anotou nada
  const f = fimProvavel({ ini, parcialEm: D(14, 10, 10), kmAgoraEm: D(14, 9, 0) }, agora);
  assert.equal(f.fim, D(14, 10, 10)); assert.equal(f.hora, "10:10"); assert.equal(f.botao, "Encerrar às 10:10");
  assert.match(f.texto, /às 10:10/);
  assert.equal(fimProvavel({ ini, parcialEm: agora - 10 * 60000 }, agora), null);   // anotou há 10 minutos: ainda está rodando
  assert.equal(fimProvavel({ ini, parcialEm: agora - MIN_PARADA_PARA_PERGUNTAR }, agora).hora, "20:00");
  assert.match(fimProvavel({ ini: D(13, 20), parcialEm: D(13, 23, 40) }, agora).texto, /ontem às 23:40/);
  assert.equal(fimProvavel(null, agora), null);
});

test("item 3: o km anotado durante a jornada vai para o turno ao encerrar", () => {
  const a = { ini: D(14, 6), parcial: 120, parcialApps: { uber: 120 }, kmAgora: 62.5, categoria: "UberX" };
  const t = turnoDaJornada(a, { id: "t1", fim: D(14, 12), pausado: 0, comb: 30 });
  assert.equal(t.km, 62.5); assert.equal(t.semGanho, true); assert.deepEqual(t.parcialApps, { uber: 120 }); assert.equal(t.comb, 30);
  assert.equal(turnoDaJornada({ ini: D(14, 6) }, { id: "t2", fim: D(14, 7) }).km, 0);
  assert.equal(turnoDaJornada({ ...a, parcialBolha: true }, { id: "t3", fim: D(14, 12) }).bolha, true);
});

test("menor: Salvar o dia só pede horas se o dia ainda não tem horas rodadas", () => {
  const t = { id: "a", ini: D(14, 6), fim: D(14, 10), apps: { uber: 100 } };
  assert.equal(diaPedeHoras([t], "2026-11-14"), false);
  assert.equal(diaPedeHoras([t], "2026-11-13"), true);
  assert.equal(diaPedeHoras([], "2026-11-14"), true);
  assert.equal(diaPedeHoras([{ id: "b", deAntes: true, manual: true, ini: D(14, 6), fim: D(14, 6), apps: { uber: 40 } }], "2026-11-14"), true);
});

test("item 5: o por hora de toda tela é o bruto; o livre de combustível tem nome próprio e os números não trocam de sentido", () => {
  assert.equal(POR_HORA_BRUTO, "Por hora (bruto)"); assert.equal(POR_HORA_LIVRE, "Por hora (depois do combustível)");
  const ms = 4 * H, antes = ritmoAoVivo({ ganho: 220, gastos: 0, ms }), depois = ritmoAoVivo({ ganho: 220, gastos: 85, ms });
  assert.equal(antes.porHora, 55); assert.equal(depois.porHora, 55);   // abastecer não muda o bruto
  assert.equal(antes.liquidoPorHora, 55); assert.equal(depois.liquidoPorHora, 33.75);   // o livre de combustível cai, e tem outro nome
  // encerrada, o dia mostra o mesmo bruto
  const t = { id: "z", ini: D(14, 6), fim: D(14, 10), pausado: 0, apps: { uber: 220 }, comb: 85 };
  assert.equal(resumoTurnos([t], "2026-11-14", "2026-11-14", {}).ganhoPorHora, 55);
});

import { fraseMelhorRegiao } from "../js/mapa.js";
test("item 9: o alto do Mapa diz a melhor região (pelas ofertas) em uma frase", () => {
  const brl = (n) => `R$ ${String(n.toFixed(2)).replace(".", ",")}`;
  assert.equal(fraseMelhorRegiao([{ k: "mais", nome: "Sé" }, { k: "melhor", nome: "República", porKm: 2.36 }], brl), "Melhor região: República, R$ 2,36 por km nas ofertas.");
  assert.equal(fraseMelhorRegiao([{ k: "mais", nome: "Sé" }], brl), "");
  assert.equal(fraseMelhorRegiao([], brl), "");
});
