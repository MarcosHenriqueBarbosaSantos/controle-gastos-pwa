import test from "node:test";
import assert from "node:assert/strict";
import { erroDaSala, formataDuracao, codigoLimpo, agrupaSalas, haQuanto, tipoDeGravacao, textoDoConvite, MAX_AUDIO_S } from "../js/salas.js";

test("erroDaSala traduz os erros do servidor para frases simples", () => {
  assert.equal(erroDaSala(new Error("devagar")), "Calma: espere uns segundos para mandar outra.");
  assert.equal(erroDaSala(new Error("codigo_invalido")), "Esse código não existe. Confira com quem te convidou.");
  assert.equal(erroDaSala(new Error("salas_demais")), "Você já criou 5 salas privadas. Saia de uma para criar outra.");
  assert.equal(erroDaSala(new Error("audio_sumiu")), "Esse áudio já foi apagado (os áudios ficam 3 dias).");
  assert.equal(erroDaSala(new Error("Could not find the function public.salas_lista")), "As salas ainda não foram ligadas no servidor.");
  assert.equal(erroDaSala(new Error("Failed to fetch")), "Sem internet agora. Confira o sinal e toque para tentar de novo.");
  assert.equal(erroDaSala(new Error("sem_login")), "Sua conta saiu do app. Entre de novo (Ajustes, Entrar) e volte aqui.");
  assert.equal(erroDaSala(new Error("JWT expired")), "Sua conta saiu do app. Entre de novo (Ajustes, Entrar) e volte aqui.");
  assert.equal(erroDaSala(new Error("algo estranho")), "Não deu para falar com o servidor. Tente de novo.");
  assert.equal(erroDaSala(undefined), "Não deu para falar com o servidor. Tente de novo.");
});

test("formataDuracao mostra minutos e segundos", () => {
  assert.equal(formataDuracao(7), "0:07");
  assert.equal(formataDuracao(20), "0:20");
  assert.equal(formataDuracao(75), "1:15");
  assert.equal(formataDuracao(undefined), "0:00");
  assert.equal(formataDuracao(-3), "0:00");
  assert.equal(MAX_AUDIO_S, 20);
});

test("codigoLimpo deixa só letras e números em maiúsculas, até 6", () => {
  assert.equal(codigoLimpo(" ab-c 12 "), "ABC12");
  assert.equal(codigoLimpo("abcdef123"), "ABCDEF");
  assert.equal(codigoLimpo(null), "");
});

test("agrupaSalas separa por tipo e ignora o que não é sala", () => {
  const g = agrupaSalas([{ id: 1, tipo: "cidade" }, { id: 2, tipo: "local" }, { id: 3, tipo: "privada" }, { id: 4, tipo: "cidade" }, { id: 5, tipo: "outra" }]);
  assert.deepEqual(g.cidade.map((s) => s.id), [1, 4]);
  assert.deepEqual(g.local.map((s) => s.id), [2]);
  assert.deepEqual(g.privada.map((s) => s.id), [3]);
  assert.deepEqual(agrupaSalas(null), { cidade: [], local: [], privada: [] });
});

test("haQuanto diz quando foi a última mensagem", () => {
  const agora = Date.parse("2026-11-27T12:00:00Z");
  assert.equal(haQuanto("2026-11-27T11:59:40Z", agora), "agora");
  assert.equal(haQuanto("2026-11-27T11:45:00Z", agora), "há 15 min");
  assert.equal(haQuanto("2026-11-27T09:00:00Z", agora), "há 3 h");
  assert.equal(haQuanto("2026-11-26T09:00:00Z", agora), "ontem");
  assert.equal(haQuanto("2026-11-20T12:00:00Z", agora), "há 7 dias");
  assert.equal(haQuanto(null, agora), "");
  assert.equal(haQuanto("lixo", agora), "");
});

test("tipoDeGravacao escolhe o primeiro formato que o aparelho sabe gravar", () => {
  assert.equal(tipoDeGravacao({ isTypeSupported: (t) => t === "audio/mp4" }), "audio/mp4");
  assert.equal(tipoDeGravacao({ isTypeSupported: () => true }), "audio/webm;codecs=opus");
  assert.equal(tipoDeGravacao({ isTypeSupported: () => false }), "");
  assert.equal(tipoDeGravacao({ isTypeSupported: () => { throw new Error("x"); } }), "");
  assert.equal(tipoDeGravacao(undefined), "");
});

test("textoDoConvite leva o nome e o código da sala", () => {
  const t = textoDoConvite("Eu e meu irmão", "ABC123");
  assert.match(t, /Eu e meu irmão/);
  assert.match(t, /ABC123/);
  assert.match(t, /meugastos\.com\.br/);
});

test("o convite da sala traz um link que abre direto e o código, para quem não usa o link", () => {
  const t = textoDoConvite("Turma", "XY12Z9");
  assert.match(t, /meugastos\.com\.br\/#sala=XY12Z9/);
  assert.match(t, /código XY12Z9/);
});
