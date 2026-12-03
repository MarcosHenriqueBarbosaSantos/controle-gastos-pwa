import test from "node:test";
import assert from "node:assert/strict";
import { pareceEventos, eventosDoTexto, eventosQueValem } from "../js/eventos.js";

const hoje = "2026-12-02";   // quarta

test("canal de WhatsApp: um bloco por evento, com local, data, início e término", () => {
  const txt = "🎤 Show Banda X\n📅 05/12 (sábado)\n⏰ Início 21h | Término previsto 00h30\n📍 Allianz Parque - Av. Francisco Matarazzo, 1705\n\n⚽ Jogo Corinthians x Santos\n📅 Hoje\n⏰ 19h30 às 21h30\n📍 Neo Química Arena";
  assert.ok(pareceEventos(txt));
  const e = eventosDoTexto(txt, hoje);
  assert.equal(e.length, 2);
  assert.equal(e[0].nome, "Show Banda X"); assert.equal(e[0].data, "2026-12-05"); assert.equal(e[0].ini, "21:00"); assert.equal(e[0].fim, "00:30"); assert.equal(e[0].fimDia, "2026-12-06");
  assert.ok(e[0].local.includes("Allianz Parque"));
  assert.equal(e[1].data, hoje); assert.equal(e[1].ini, "19:30"); assert.equal(e[1].fim, "21:30"); assert.ok(e[1].local.includes("Neo Química Arena"));
});
test("lista em linhas: um evento por linha", () => {
  const e = eventosDoTexto("Eventos de amanhã:\nAllianz Parque – Show Y – 20h às 23h\nAnhembi – Feira Z – 10h às 18h", hoje);
  assert.equal(e.length, 2); assert.equal(e[0].data, "2026-12-03"); assert.equal(e[0].ini, "20:00"); assert.equal(e[1].fim, "18:00");
});
test("texto comum não é evento; eventos que já passaram somem", () => {
  assert.equal(pareceEventos("Paguei a conta de luz de 120 reais"), false);
  const e = [{ nome: "a", data: "2026-12-01", ini: "20:00", fim: "22:00", fimDia: "2026-12-01" }, { nome: "b", data: hoje, ini: "19:00", fim: "23:00", fimDia: hoje }, { nome: "c", data: "2026-12-05", ini: "21:00", fim: null, fimDia: "2026-12-05" }];
  assert.deepEqual(eventosQueValem(e, hoje, "20:00").map((x) => x.nome), ["b", "c"]);
  assert.deepEqual(eventosQueValem(e, hoje, "23:30").map((x) => x.nome), ["c"]);
});
