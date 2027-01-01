import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { htmlAvisos, treinoValido, trocaDia } from "../js/avisos-tela.js";
import { lembreteDoTreino, eventosParaAvisar, avisoDoEvento, avisoDoTreino } from "../supabase/functions/avisos/mensagem.js";
const tudo = { cozinha: true, treino: true, eventos: true, grupo: true };
test("avisos: só aparece o que o servidor já sabe mandar, e motorista só para quem dirige", () => {
  const nada = htmlAvisos({ mot: true }), todos = htmlAvisos({ mot: true, sabe: tudo, cozinha: false });
  for (const id of ["ajTreino", "ajGrupo", "ajEventos", "ajCozinha"]) { assert.ok(!nada.includes(`id="${id}"`), id); assert.ok(todos.includes(`id="${id}"`), id); }
  assert.ok(nada.includes('id="ajJornada"') && !htmlAvisos({ sabe: tudo }).includes("Motorista"));
  for (const id of ["ajLimite", "ajMeta", "ajSemDin", "ajSemana", "ajNoite", "ajCartao"]) assert.ok(nada.includes(`id="${id}"`), id);
});
test("avisos: o novo vem desligado, e o que já vinha ligado continua", () => {
  const h = htmlAvisos({ mot: true, sabe: tudo }); for (const id of ["ajTreino", "ajGrupo", "ajEventos", "ajNoite"]) assert.ok(!h.includes(`id="${id}" checked`), id);
  for (const id of ["ajLimite", "ajMeta", "ajSemana", "ajJornada"]) assert.ok(h.includes(`id="${id}" checked`), id);
});
test("treino: dado estranho vira o padrão, e o último dia não sai", () => {
  assert.deepEqual(treinoValido({ on: true, h: 99, d: "x" }), { on: true, h: 18, d: [1, 2, 3, 4, 5] });
  assert.deepEqual(trocaDia({ on: true, h: 7, d: [3] }, 3).d, [3]); assert.deepEqual(trocaDia({ on: true, h: 7, d: [3] }, 1).d, [1, 3]);
  assert.equal(lembreteDoTreino({ on: true, h: 18, d: [5] }, 5, 18), true); assert.equal(lembreteDoTreino({ on: true, h: 18, d: [5] }, 6, 18), false); assert.equal(lembreteDoTreino({ on: false, h: 18, d: [5] }, 5, 18), false);
});
test("eventos: cada um cai em uma passada só, e praia ou interior respeita a região", () => {
  const e = { nome: "Jogo", g: "perto", pico: "2027-01-05T23:00" }, d = { eventos: [e, { nome: "Sem hora" }] }, em = (h) => Date.parse(`2027-01-05T${h}:15:00-03:00`);
  assert.deepEqual(["18", "19", "20", "21", "22"].map((h) => eventosParaAvisar(d, em(h)).length), [0, 0, 1, 0, 0]);
  const i = { eventos: [{ ...e, g: "interior" }] }; assert.deepEqual(["todas", "interior", "praia", "centro"].map((r) => eventosParaAvisar(i, em("20"), r).length), [1, 1, 0, 0]);
  assert.equal(avisoDoEvento([e], "https://a/").corpo, "O público deve sair perto das 23h. Veja se compensa ir."); assert.ok(avisoDoEvento([e, e], "https://a/").titulo.startsWith("2 eventos")); assert.ok(avisoDoTreino("https://a/").url.endsWith("atalho=treino"));
});
test("os atalhos das notificações novas existem no app", () => { const a = readFileSync(new URL("../js/app.js", import.meta.url), "utf8"); for (const x of ["treino", "onde"]) assert.ok(a.includes(`atalho === "${x}"`), x); });
test("a lista de avisos fecha tudo o que abre", () => { for (const o of [{}, { mot: true, sabe: tudo, cozinha: true }]) { const h = htmlAvisos(o); assert.equal(h.split("<div").length, h.split("</div>").length); } });
