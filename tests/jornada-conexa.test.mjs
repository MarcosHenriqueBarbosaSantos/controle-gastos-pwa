import test from "node:test";
import assert from "node:assert/strict";
import { ultimaAtividade, perguntaDoFim, rotuloDoDia, fraseDaJornada, ondeEntra, ondeEntraNoDia, avisoDaJornada, pausaAposEdicao, sobreposicao, caixaDoDia,
  HORAS_JORNADA_ABSURDA, resumoTurnos, resumoDoTurno, painelDoPeriodo, ganhoDoTurno } from "../js/motorista.js";
import { fatiaTurnos, diaDoTurno, diaDeTrabalho } from "../js/dia.js";
import { resumoAnualDoMotorista } from "../js/anual.js";

const H = 3600000, MIN = 60000;
const em = (d, h = 0, m = 0, mes = 11, ano = 2026) => new Date(ano, mes - 1, d, h, m, 0, 0).getTime();   // 14/11/2026 é sábado
const turno = (id, ini, fim, extra = {}) => ({ id, ini, fim, pausado: 0, apps: { uber: 100 }, viagensApp: {}, gastos: {}, viagens: 5, km: 80, comb: 0, ...extra });

/* ---------- Dia de trabalho e rótulos ---------- */
test("rotuloDoDia: hoje, ontem e dd/mm (inclusive na virada de mês e de ano)", () => {
  assert.equal(rotuloDoDia("2026-11-14", "2026-11-14"), "hoje");
  assert.equal(rotuloDoDia("2026-11-13", "2026-11-14"), "ontem");
  assert.equal(rotuloDoDia("2026-11-30", "2026-12-01"), "ontem");
  assert.equal(rotuloDoDia("2025-12-31", "2026-01-01"), "ontem");
  assert.equal(rotuloDoDia("2026-11-10", "2026-11-14"), "10/11");
  assert.equal(rotuloDoDia("2026-11-15", "2026-11-14"), "15/11");
});

test("fraseDaJornada: aberta, pausada, encerrada, de ontem e lançada à mão", () => {
  const agora = em(14, 14, 0);
  assert.equal(fraseDaJornada({ ini: em(14, 6, 10) }, agora), "jornada de hoje, 06:10 às agora");
  assert.equal(fraseDaJornada({ ini: em(14, 6, 10), pausaIni: em(14, 13) }, agora), "jornada de hoje, 06:10 às agora (pausada)");
  assert.equal(fraseDaJornada({ ini: em(14, 6, 10), fim: em(14, 12) }, agora), "jornada de hoje, 06:10 às 12:00");
  assert.equal(fraseDaJornada({ ini: em(13, 18, 0), fim: em(13, 23, 30) }, agora), "jornada de ontem, 18:00 às 23:30");
  assert.equal(fraseDaJornada({ ini: em(10, 8, 0), fim: em(10, 12, 0) }, agora), "jornada de 10/11, 08:00 às 12:00");
  assert.equal(fraseDaJornada({ ini: em(13, 4, 0), fim: em(13, 12, 0), manual: true }, agora), "dia ontem, lançado à mão (sem horário)");
  assert.equal(fraseDaJornada({ ini: em(10, 4, 0), fim: em(10, 12, 0), manual: true }, agora), "dia 10/11, lançado à mão (sem horário)");
  assert.equal(fraseDaJornada(null, agora), "");
  assert.equal(fraseDaJornada({}, agora), "");
});

test("a jornada que passa das 04h continua no dia de trabalho em que começou", () => {
  const agora = em(15, 2, 0);   // 02:00 de domingo ainda é o sábado de trabalho
  assert.equal(diaDeTrabalho(agora), "2026-11-14");
  assert.equal(fraseDaJornada({ ini: em(14, 20, 0) }, agora), "jornada de hoje, 20:00 às agora");
  assert.equal(fraseDaJornada({ ini: em(14, 20, 0) }, em(15, 4, 30)), "jornada de ontem, 20:00 às agora");
});

/* ---------- Iniciar, pausar, continuar, encerrar: onde o lançamento entra ---------- */
test("ondeEntra: jornada rodando recebe o lançamento; pausada e continuada dizem o estado", () => {
  const agora = em(14, 10, 0), ativo = { ini: em(14, 6, 10) };
  const r = ondeEntra({ turnos: [], ativo, agora });
  assert.equal(r.tipo, "andamento"); assert.equal(r.turnoId, null);
  assert.equal(r.frase, "Entrou na jornada de hoje, 06:10 às agora.");
  assert.match(ondeEntra({ turnos: [], ativo: { ...ativo, pausaIni: em(14, 9) }, agora }).frase, /\(pausada\)\.$/);
  assert.doesNotMatch(ondeEntra({ turnos: [], ativo: { ...ativo, pausaIni: null, pausado: 20 * MIN }, agora }).frase, /pausada/);
});

test("ondeEntra: jornada rodando ganha da encerrada (duas no mesmo dia)", () => {
  const agora = em(14, 18, 0), antes = turno("a", em(14, 6, 0), em(14, 12, 0));
  const r = ondeEntra({ turnos: [antes], ativo: { ini: em(14, 15, 0) }, agora });
  assert.equal(r.tipo, "andamento"); assert.match(r.frase, /15:00 às agora/);
});

test("ondeEntra: depois de encerrar, vai para a última jornada encerrada do dia e diz isso", () => {
  const agora = em(14, 18, 0), a = turno("a", em(14, 6, 0), em(14, 10, 0)), b = turno("b", em(14, 12, 0), em(14, 16, 30));
  const r = ondeEntra({ turnos: [a, b], ativo: null, agora });
  assert.equal(r.tipo, "encerrada"); assert.equal(r.turnoId, "b");
  assert.equal(r.frase, "Entrou na jornada de hoje, 12:00 às 16:30, que você já encerrou.");
  assert.equal(ondeEntra({ turnos: [b, a], agora }).turnoId, "b");   // a ordem da lista não muda o resultado
});

test("ondeEntra: sem jornada nenhuma hoje, entra só no dia e avisa como contar as horas", () => {
  const agora = em(14, 18, 0);
  for (const turnos of [[], undefined, [turno("o", em(13, 8, 0), em(13, 12, 0))]]) {   // a de ontem não serve para hoje
    const r = ondeEntra({ turnos, ativo: null, agora });
    assert.equal(r.tipo, "dia"); assert.equal(r.turnoId, null);
    assert.match(r.frase, /^Entrou no dia de hoje, sem jornada\. .*inicie uma jornada\.$/);
  }
  assert.equal(ondeEntra().tipo, "dia");
});

test("ondeEntra: lançada à mão, 'de antes', sem fim e no futuro não recebem lançamento", () => {
  const agora = em(14, 18, 0);
  const fora = [turno("m", em(14, 4, 0), em(14, 12, 0), { manual: true }), turno("d", em(14, 7, 0), em(14, 8, 0), { deAntes: true }),
    turno("v", em(14, 9, 0), em(14, 9, 0)), turno("f", em(14, 19, 0), em(14, 21, 0))];
  assert.equal(ondeEntra({ turnos: fora, agora }).tipo, "dia");
});

test("ondeEntra: esqueceu de encerrar (jornada de ontem ainda aberta) diz 'de ontem'", () => {
  const r = ondeEntra({ ativo: { ini: em(13, 18, 0) }, agora: em(14, 9, 0) });
  assert.equal(r.tipo, "andamento"); assert.equal(r.frase, "Entrou na jornada de ontem, 18:00 às agora.");
});

test("ondeEntra: passou das 04h vira outro dia de trabalho; antes das 04h ainda é o mesmo", () => {
  const noite = turno("n", em(14, 22, 0), em(15, 1, 30));   // sábado 22:00 até domingo 01:30
  assert.equal(ondeEntra({ turnos: [noite], agora: em(15, 2, 30) }).turnoId, "n");   // 02:30 ainda é o sábado de trabalho
  assert.equal(ondeEntra({ turnos: [noite], agora: em(15, 3, 59) }).turnoId, "n");
  assert.equal(ondeEntra({ turnos: [noite], agora: em(15, 4, 0) }).tipo, "dia");   // às 04:00 começa o domingo
  const virada = turno("v", em(14, 23, 0), em(15, 5, 0));   // termina depois das 04h: o fim já é do dia novo
  assert.equal(ondeEntra({ turnos: [virada], agora: em(15, 9, 0) }).turnoId, "v");
});

/* ---------- Lançar o dia ---------- */
test("ondeEntraNoDia: dia sem nada, com uma jornada, com duas e só com lançamento à mão", () => {
  const hoje = "2026-11-14";
  const vazio = ondeEntraNoDia([], "2026-11-14", hoje);
  assert.deepEqual([vazio.n, vazio.ganho], [0, 0]); assert.equal(vazio.frase, "Entra hoje, um dia sem jornada: fica como dia lançado à mão.");
  const a = turno("a", em(14, 6, 10), em(14, 12, 0), { apps: { uber: 150.5 } }), b = turno("b", em(14, 15, 0), em(14, 18, 0), { apps: { "99": 80 } });
  const um = ondeEntraNoDia([a], "2026-11-14", hoje);
  assert.equal(um.n, 1); assert.equal(um.ganho, 150.5);
  assert.match(um.frase, /^Hoje já tem 1 jornada \(06:10 às 12:00\) e R\$\s150,50\. O que você lançar soma com isso\.$/);
  const dois = ondeEntraNoDia([a, b], "2026-11-14", hoje);
  assert.equal(dois.n, 2); assert.equal(dois.ganho, 230.5); assert.match(dois.frase, /2 jornadas \(06:10 às 12:00, 15:00 às 18:00\)/);
  const mao = turno("m", em(13, 4, 0), em(13, 12, 0), { manual: true, apps: { uber: 90 } });
  const m = ondeEntraNoDia([mao], "2026-11-13", hoje);
  assert.equal(m.n, 0); assert.equal(m.ganho, 90); assert.match(m.frase, /^Ontem já tem um lançamento à mão e R\$\s90,00\./);
});

test("ondeEntraNoDia: dia antigo, 'de antes' fora e jornada que cruza as 04h conta nos dois dias", () => {
  const hoje = "2026-11-14";
  assert.match(ondeEntraNoDia([], "2026-11-10", hoje).frase, /^Entra em 10\/11, um dia sem jornada/);
  const antes = turno("d", em(14, 7, 0), em(14, 8, 0), { deAntes: true, apps: { uber: 40 } });
  assert.equal(ondeEntraNoDia([antes], "2026-11-14", hoje).n, 0);
  assert.match(ondeEntraNoDia([antes], "2026-11-14", hoje).frase, /um dia sem jornada/);
  const noite = turno("n", em(14, 22, 0), em(15, 2, 0), { apps: { uber: 100 } });   // tudo antes das 04h: um dia de trabalho só (o Uber corta às 04h; o 99 cortaria à meia-noite)
  assert.equal(ondeEntraNoDia([noite], "2026-11-14", hoje).ganho, 100);
  assert.equal(ondeEntraNoDia([noite], "2026-11-15", hoje).n, 0);
  const longa = turno("l", em(14, 23, 0), em(15, 6, 0), { apps: { uber: 70 } });   // cruza as 04h: 5h num dia, 2h no outro
  const f = fatiaTurnos([longa]);
  assert.equal(f.length, 2);
  assert.equal(ondeEntraNoDia([longa], "2026-11-14", hoje).ganho + ondeEntraNoDia([longa], "2026-11-15", hoje).ganho, 70);
});

/* ---------- Jornada esquecida, longa demais ou curta demais ---------- */
test("avisoDaJornada: mais de 20 h, menos de 1 min, curta sem corridas e jornada normal", () => {
  assert.equal(HORAS_JORNADA_ABSURDA, 20);
  const longa = avisoDaJornada(turno("l", em(13, 8, 0), em(14, 8, 1)));   // 24 h
  assert.equal(longa.tipo, "longa"); assert.equal(longa.acao, "corrigir"); assert.match(longa.texto, /Mais de 20 horas/);
  assert.equal(avisoDaJornada(turno("l", em(14, 0, 0), em(14, 20, 0))), null);   // exatamente 20 h: ainda vale
  assert.equal(avisoDaJornada(turno("l", em(14, 0, 0), em(14, 20, 1))).tipo, "longa");
  const pausada = turno("p", em(13, 8, 0), em(14, 8, 0), { pausado: 6 * H });   // 24 h no relógio, 18 h trabalhadas
  assert.equal(avisoDaJornada(pausada), null);
  const teste = avisoDaJornada(turno("t", em(14, 8, 0), em(14, 8, 0) + 30000));
  assert.equal(teste.tipo, "teste"); assert.equal(teste.acao, "descartar"); assert.match(teste.texto, /Menos de 1 minuto/);
  const curta = avisoDaJornada(turno("c", em(14, 8, 0), em(14, 8, 5), { apps: {}, km: 0, viagens: 0 }));
  assert.equal(curta.tipo, "curta"); assert.equal(curta.acao, "descartar");
  assert.equal(avisoDaJornada(turno("c", em(14, 8, 0), em(14, 8, 5), { apps: {}, km: 0, viagens: 0, parcialApps: { uber: 30 } })), null);
  assert.equal(avisoDaJornada(turno("c", em(14, 8, 0), em(14, 8, 5), { apps: {}, km: 2, viagens: 0 })), null);
  assert.equal(avisoDaJornada(turno("c", em(14, 8, 0), em(14, 8, 5), { apps: {}, km: 0, viagens: 1 })), null);
  assert.equal(avisoDaJornada(turno("ok", em(14, 8, 0), em(14, 14, 0))), null);
});

test("avisoDaJornada: aberta, lançada à mão e 'de antes' nunca recebem aviso; nulo não quebra", () => {
  assert.equal(avisoDaJornada(null), null);
  assert.equal(avisoDaJornada({ ini: em(14, 8, 0) }), null);
  assert.equal(avisoDaJornada(turno("m", em(13, 4, 0), em(14, 20, 0), { manual: true })), null);
  assert.equal(avisoDaJornada(turno("d", em(14, 8, 0), em(14, 8, 0) + 1000, { deAntes: true })), null);
});

test("ultimaAtividade: a última vez que anotou ganho ou km, só dentro da jornada", () => {
  const ini = em(14, 6, 0), agora = em(14, 22, 0);
  assert.equal(ultimaAtividade({ ini }, agora), null);
  assert.equal(ultimaAtividade(null, agora), null);
  assert.equal(ultimaAtividade({ ini, parcialEm: em(14, 12, 0) }, agora), em(14, 12, 0));
  assert.equal(ultimaAtividade({ ini, parcialEm: em(14, 12, 0), kmAgoraEm: em(14, 15, 0) }, agora), em(14, 15, 0));
  assert.equal(ultimaAtividade({ ini, parcialEm: em(14, 12, 0), kmAgoraEm: agora + H }, agora), em(14, 12, 0), "futuro não vale");
  assert.equal(ultimaAtividade({ ini, parcialEm: ini - H }, agora), null, "antes do início não vale");
  assert.equal(ultimaAtividade({ ini, parcialEm: ini }, agora), null);
});

test("perguntaDoFim: esqueceu de encerrar com ganho anotado há horas oferece 'Encerrar às HH:MM'", () => {
  const ini = em(14, 6, 0), agora = em(15, 1, 0), ativo = { ini, parcialEm: em(14, 17, 40) };   // 19 h aberta, última nota às 17:40
  const p = perguntaDoFim({ ativo, agora, origem: "longa" });
  assert.equal(p.agora, false); assert.equal(p.fim, em(14, 17, 40)); assert.equal(p.hora, "17:40");
  assert.equal(p.botaoEncerra, "Encerrar às 17:40"); assert.equal(p.botaoSegue, "Continuar");
  assert.match(p.texto, /aberta há 19 horas/); assert.match(p.texto, /às 17:40/);
  const km = perguntaDoFim({ ativo: { ini, kmAgoraEm: em(14, 20, 15) }, agora, origem: "longa" });
  assert.equal(km.botaoEncerra, "Encerrar às 20:15");
});

test("perguntaDoFim: sem anotação, ou com anotação recente, pergunta 'Encerrar agora'; jornada curta não pergunta", () => {
  const ini = em(14, 6, 0), agora = em(15, 1, 0);
  const sem = perguntaDoFim({ ativo: { ini }, agora, origem: "longa" });
  assert.equal(sem.agora, true); assert.equal(sem.fim, agora); assert.equal(sem.botaoEncerra, "Encerrar agora");
  const recente = perguntaDoFim({ ativo: { ini, parcialEm: agora - 2 * H }, agora, origem: "longa" });   // anotou há 2 h: ainda deve estar rodando
  assert.equal(recente.botaoEncerra, "Encerrar agora");
  assert.equal(perguntaDoFim({ ativo: { ini, parcialEm: em(14, 17, 0) }, agora: em(14, 18, 0), origem: "longa" }), null);   // 12 h: não é longa
  assert.equal(perguntaDoFim({ ativo: null, agora, origem: "longa" }), null);
  // já perguntou nesta abertura, ou há menos de 2 horas: silêncio
  assert.equal(perguntaDoFim({ ativo: { ini, parcialEm: em(14, 12, 0) }, agora, origem: "longa", jaPerguntouNestaAbertura: true }), null);
  assert.equal(perguntaDoFim({ ativo: { ini, parcialEm: em(14, 12, 0) }, agora, origem: "longa", ultimaPergunta: agora - 30 * MIN }), null);
});

test("perguntaDoFim: a pausa não faz a jornada parecer longa; o aviso do Android segue como antes", () => {
  const ini = em(14, 6, 0), agora = em(14, 22, 0);   // 16 h no relógio
  assert.equal(perguntaDoFim({ ativo: { ini, pausado: 4 * H }, agora, origem: "longa" }), null);   // 12 h de trabalho
  const fim = em(14, 18, 42), p = perguntaDoFim({ ativo: { ini, parcialEm: em(14, 10, 0) }, origem: "android", fimj: fim, agora });
  assert.equal(p.fim, fim); assert.equal(p.botaoEncerra, "Encerrar às 18:42");
});

/* ---------- Editar, juntar e dividir: pausa e sobreposição ---------- */
test("pausaAposEdicao: a pausa nunca passa do tempo que sobrou", () => {
  assert.equal(pausaAposEdicao(30 * MIN, em(14, 8, 0), em(14, 12, 0)), 30 * MIN);
  assert.equal(pausaAposEdicao(2 * H, em(14, 8, 0), em(14, 9, 0)), H, "encurtou a jornada: a pausa cabe no que sobrou");
  assert.equal(pausaAposEdicao(2 * H, em(14, 8, 0), em(14, 8, 0)), 0);
  assert.equal(pausaAposEdicao(2 * H, em(14, 9, 0), em(14, 8, 0)), 0, "fim antes do começo");
  for (const ruim of [undefined, null, NaN, -5, "abc", 0]) assert.equal(pausaAposEdicao(ruim, em(14, 8, 0), em(14, 12, 0)), 0, String(ruim));
  assert.equal(pausaAposEdicao("600000", em(14, 8, 0), em(14, 12, 0)), 600000);
});

test("sobreposicao: quem se cruza com o horário novo (encostar não é cruzar)", () => {
  const a = turno("a", em(14, 6, 0), em(14, 10, 0)), b = turno("b", em(14, 12, 0), em(14, 16, 0)), lista = [a, b];
  assert.deepEqual(sobreposicao(lista, em(14, 10, 0), em(14, 12, 0)), [], "cabe exatamente entre as duas");
  assert.deepEqual(sobreposicao(lista, em(14, 9, 0), em(14, 13, 0)).map((t) => t.id), ["a", "b"]);
  assert.deepEqual(sobreposicao(lista, em(14, 7, 0), em(14, 8, 0)).map((t) => t.id), ["a"], "dentro de uma");
  assert.deepEqual(sobreposicao(lista, em(14, 5, 0), em(14, 17, 0)).map((t) => t.id), ["a", "b"], "cobre as duas");
  assert.deepEqual(sobreposicao(lista, em(14, 16, 0), em(14, 18, 0)), []);
  assert.deepEqual(sobreposicao(lista, em(14, 9, 0), em(14, 13, 0), "a").map((t) => t.id), ["b"], "editar a própria jornada não conta contra ela");
  assert.deepEqual(sobreposicao(undefined, 1, 2), []);
});

test("sobreposicao: lançada à mão, 'de antes', aberta e sem horário real ficam de fora", () => {
  const lista = [turno("m", em(14, 4, 0), em(14, 12, 0), { manual: true }), turno("d", em(14, 6, 0), em(14, 7, 0), { deAntes: true }), { id: "ab", ini: em(14, 6, 0) }, turno("z", em(14, 8, 0), em(14, 8, 0)), null];
  assert.deepEqual(sobreposicao(lista, em(14, 5, 0), em(14, 11, 0)), []);
});

test("dividir uma jornada em duas e juntar duas em uma não cria sobreposição", () => {
  const inteira = turno("i", em(14, 6, 0), em(14, 18, 0), { pausado: 2 * H });
  const meio = em(14, 12, 0), p1 = pausaAposEdicao(inteira.pausado, inteira.ini, meio), p2 = pausaAposEdicao(inteira.pausado - p1, meio, inteira.fim);
  const a = { ...inteira, id: "a", fim: meio, pausado: p1 }, b = { ...inteira, id: "b", ini: meio, pausado: p2 };
  assert.equal(p1 + p2, 2 * H);
  assert.deepEqual(sobreposicao([b], a.ini, a.fim), []);
  assert.deepEqual(sobreposicao([a], b.ini, b.fim), []);
  // juntar: a jornada nova vai do começo da primeira ao fim da segunda e só cruza com as duas que ela substitui
  const junta = { ini: a.ini, fim: b.fim, pausado: a.pausado + b.pausado };
  assert.deepEqual(sobreposicao([a, b], junta.ini, junta.fim).map((t) => t.id), ["a", "b"]);
  assert.deepEqual(sobreposicao([a, b], junta.ini, junta.fim, "a").map((t) => t.id), ["b"]);
  assert.equal(pausaAposEdicao(junta.pausado, junta.ini, junta.fim), 2 * H);
});

test("editar o horário para cima de outra jornada é percebido; cabendo na folga, não", () => {
  const a = turno("a", em(14, 6, 0), em(14, 10, 0)), b = turno("b", em(14, 11, 0), em(14, 15, 0));
  assert.equal(sobreposicao([a, b], em(14, 6, 0), em(14, 12, 0), "a").length, 1);   // esticar o fim da primeira até 12:00 bate na segunda
  assert.equal(sobreposicao([a, b], em(14, 6, 0), em(14, 10, 59), "a").length, 0);
});

/* ---------- Lançar sem jornada ou depois de encerrar; números iguais em todas as telas ---------- */
test("caixaDoDia: o dinheiro do dia pelas fatias, com e sem o combustível", () => {
  const a = turno("a", em(14, 6, 0), em(14, 12, 0), { apps: { uber: 200 }, comb: 40 }), b = turno("b", em(14, 15, 0), em(14, 18, 0), { apps: { "99": 80.5 }, comb: 0 });
  const o = turno("o", em(13, 6, 0), em(13, 12, 0), { apps: { uber: 999 } });
  assert.equal(caixaDoDia([a, b, o], "2026-11-14"), 240.5);
  assert.equal(caixaDoDia([a, b, o], "2026-11-14", { tiraComb: false }), 280.5);
  assert.equal(caixaDoDia([a, b, o], "2026-11-13"), 999);
  assert.equal(caixaDoDia([], "2026-11-14"), 0);
  assert.equal(caixaDoDia(undefined, "2026-11-14"), 0);
  assert.equal(caixaDoDia([{ ini: em(14, 6, 0), apps: { uber: 50 } }], "2026-11-14"), 0, "jornada aberta não entra no caixa");
});

test("ganho lançado sem jornada, lançado à mão ou depois de encerrar entra no mesmo dia, uma vez só", () => {
  const encerrada = turno("e", em(14, 6, 0), em(14, 12, 0), { apps: { uber: 150 } });
  const mao = turno("m", em(14, 4, 0), em(14, 4, 0), { manual: true, apps: { "99": 60 }, viagens: 3 });   // "Lançar o dia" sem horas
  const turnos = [encerrada, mao];
  assert.equal(caixaDoDia(turnos, "2026-11-14"), 210);
  assert.equal(ondeEntraNoDia(turnos, "2026-11-14", "2026-11-14").ganho, 210);
  assert.equal(ondeEntra({ turnos, ativo: null, agora: em(14, 20, 0) }).turnoId, "e", "a lançada à mão nunca recebe lançamento novo");
});

test("os mesmos números em Início, Jornada, Ganhos, Mapa, Lançar o dia e Resumo do ano", () => {
  const hoje = "2026-11-14";
  const turnos = [
    turno("a", em(14, 6, 0), em(14, 12, 0), { apps: { uber: 200, "99": 55.5 }, km: 120, comb: 30 }),
    turno("b", em(14, 15, 0), em(14, 18, 0), { apps: { uber: 80 }, km: 40, comb: 10 }),
    turno("m", em(14, 4, 0), em(14, 4, 0), { manual: true, apps: { "99": 60 }, km: 0, viagens: 3 }),
    turno("n", em(14, 23, 0), em(15, 6, 0), { apps: { uber: 70 }, km: 70, comb: 14 }),   // cruza as 04h: parte cai no domingo
    turno("o", em(13, 6, 0), em(13, 12, 0), { apps: { uber: 300 } }),
  ];
  const dia = (iso) => resumoTurnos(turnos, iso, iso, null);
  for (const iso of ["2026-11-13", "2026-11-14", "2026-11-15"]) {
    const r = dia(iso), caixa = caixaDoDia(turnos, iso, { tiraComb: false }), tela = ondeEntraNoDia(turnos, iso, hoje);
    assert.equal(caixa, r.ganho, `caixa do dia ${iso}`);   // o que Início, Jornada e Ganhos somam
    assert.equal(tela.ganho, r.ganho, `Lançar o dia ${iso}`);
    assert.equal(painelDoPeriodo(turnos, "dia", iso, null).faturamento, r.ganho, `painel ${iso}`);
  }
  // o mês inteiro: a soma dos dias, o Resumo do ano e a soma do Mapa (jornada por jornada) são o mesmo dinheiro
  const porDia = ["2026-11-13", "2026-11-14", "2026-11-15"].reduce((s, d) => s + dia(d).ganho, 0);
  const total = turnos.reduce((s, t) => s + ganhoDoTurno(t), 0);
  assert.equal(Math.round(porDia * 100), Math.round(total * 100));
  assert.equal(Math.round(resumoTurnos(turnos, "2026-11-01", "2026-11-30", null).ganho * 100), Math.round(total * 100));
  const mapa = turnos.filter((t) => !t.manual).reduce((s, t) => s + resumoDoTurno(t, null).ganho, 0);
  assert.equal(Math.round(mapa * 100), Math.round((total - 60) * 100), "o Mapa só tem jornadas com horário");
  const ano = resumoAnualDoMotorista({ st: { lancamentos: [], fixos: [] }, turnos, ano: 2026, ate: "2026-11-30" });
  assert.equal(Math.round(ano.ganhoApps * 100), Math.round(total * 100), "Resumo do ano");
  // o caixa tira só o combustível lançado
  assert.equal(caixaDoDia(turnos, "2026-11-14"), Math.round((caixaDoDia(turnos, "2026-11-14", { tiraComb: false }) - fatiaTurnos(turnos).filter((t) => diaDoTurno(t) === "2026-11-14").reduce((s, t) => s + (Number(t.comb) || 0), 0)) * 100) / 100);
});
