import test from "node:test";
import assert from "node:assert/strict";
import { fimInformado, fimDaJornada, pausadoAteOFim, perguntaDoFim, horaDoFim, SILENCIO_PERGUNTA_MS } from "../js/motorista.js";

const H = 3600000, ini = new Date(2026, 10, 14, 6, 0, 0).getTime(), agora = new Date(2026, 10, 14, 20, 30, 0).getTime();

test("fimj: só vale número depois do início e que não esteja no futuro", () => {
  const ok = new Date(2026, 10, 14, 18, 42).getTime();
  assert.equal(fimInformado(ok, ini, agora), ok);
  assert.equal(fimInformado(String(ok), ini, agora), ok);
  for (const ruim of [null, undefined, "", "abc", "12x", NaN, ini, ini - 1, agora + 1, -5, "1e9"]) assert.equal(fimInformado(ruim, ini, agora), null, String(ruim));
  assert.equal(fimInformado(agora, ini, agora), agora);
});
test("fimDaJornada: o pedido válido, senão o agora", () => {
  const ok = ini + 5 * H;
  assert.equal(fimDaJornada(ok, ini, agora), ok);
  assert.equal(fimDaJornada(agora + H, ini, agora), agora);
  assert.equal(fimDaJornada(null, ini, agora), agora);
});
test("pausa até o fim: soma a pausa aberta só até o fim e nunca passa do tempo da jornada", () => {
  assert.equal(pausadoAteOFim({ ini, pausado: 600000 }, ini + 5 * H), 600000);
  assert.equal(pausadoAteOFim({ ini, pausado: 600000, pausaIni: ini + 4 * H }, ini + 5 * H), 600000 + H);
  assert.equal(pausadoAteOFim({ ini, pausado: 600000, pausaIni: ini + 6 * H }, ini + 5 * H), 600000);
  assert.equal(pausadoAteOFim({ ini, pausado: 20 * H }, ini + 2 * H), 2 * H);
});
test("pergunta do Android: texto com a hora, botões e fim certo", () => {
  const fim = new Date(2026, 10, 14, 18, 42).getTime();
  const p = perguntaDoFim({ ativo: { ini }, origem: "android", fimj: fim, agora });
  assert.equal(p.fim, fim); assert.equal(p.agora, false); assert.equal(p.hora, "18:42");
  assert.match(p.texto, /às 18:42\. Encerrar a jornada nesse horário\?/);
  assert.equal(p.botaoEncerra, "Encerrar às 18:42"); assert.equal(p.botaoSegue, "Continuar jornada");
});
test("pergunta do Android: fimj ruim usa o agora e diz 'Encerrar agora'", () => {
  for (const ruim of [undefined, "xx", agora + H, ini - H]) {
    const p = perguntaDoFim({ ativo: { ini }, origem: "android", fimj: ruim, agora });
    assert.equal(p.fim, agora); assert.equal(p.agora, true); assert.equal(p.botaoEncerra, "Encerrar agora");
  }
});
test("pergunta do Android: fim de outro dia avisa o dia; pausada também pergunta; sem jornada não pergunta", () => {
  const ont = new Date(2026, 10, 13, 23, 10).getTime(), ini2 = new Date(2026, 10, 13, 15, 0).getTime();
  assert.match(perguntaDoFim({ ativo: { ini: ini2 }, origem: "android", fimj: ont, agora }).texto, /ontem às 23:10/);
  assert.ok(perguntaDoFim({ ativo: { ini, pausaIni: ini + H }, origem: "android", fimj: ini + 3 * H, agora }));
  assert.equal(perguntaDoFim({ ativo: null, origem: "android", fimj: ini + H, agora }), null);
});
test("pergunta de jornada longa: só com mais de 14 horas rodando, e Encerrar agora", () => {
  assert.equal(perguntaDoFim({ ativo: { ini: agora - 13 * H }, agora }), null);
  const p = perguntaDoFim({ ativo: { ini: agora - 15 * H }, agora });
  assert.equal(p.botaoEncerra, "Encerrar agora"); assert.equal(p.botaoSegue, "Continuar"); assert.equal(p.fim, agora);
  assert.equal(perguntaDoFim({ ativo: { ini: agora - 15 * H, pausado: 3 * H }, agora }), null, "a pausa não conta como rodando");
});
test("pergunta de jornada longa: uma vez por abertura e não antes de 2 horas da última", () => {
  const a = { ini: agora - 16 * H };
  assert.equal(perguntaDoFim({ ativo: a, agora, jaPerguntouNestaAbertura: true }), null);
  assert.equal(perguntaDoFim({ ativo: a, agora, ultimaPergunta: agora - SILENCIO_PERGUNTA_MS + 60000 }), null);
  assert.ok(perguntaDoFim({ ativo: a, agora, ultimaPergunta: agora - SILENCIO_PERGUNTA_MS - 60000 }));
  assert.ok(perguntaDoFim({ ativo: a, agora, ultimaPergunta: 0 }));
});
test("horaDoFim: dois dígitos", () => assert.equal(horaDoFim(new Date(2026, 10, 14, 7, 5).getTime()), "07:05"));
