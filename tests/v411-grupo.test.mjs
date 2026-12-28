import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { encontros, juntaFeitos, nomesDe, placarDaSemana, textoDoEncontro, textoDoFeito, textoDoVou } from "../js/grupo.js";
import { avisoDoGrupo } from "../supabase/functions/avisos/mensagem.js";
import { criaHandler } from "../supabase/functions/avisos/handler.js";

const HOJE = "2026-12-28", dia = (x) => x.slice(0, 10);
const m = (id, apelido, quem, texto, eu = false) => ({ id, apelido, tipo: "texto", texto, criado: `${HOJE}T10:00:00`, eu, ...(quem ? { quem } : {}) });

test("duas pessoas com o mesmo apelido têm lugares separados no ranking", () => {
  const p = placarDaSemana([m(1, "Ana", "a", textoDoFeito("treino", 2)), m(2, "Ana", "b", textoDoFeito("treino", 1)), m(3, "Ana", "c", textoDoFeito("agua", 1), true)], HOJE, dia);
  assert.deepEqual(p.map((x) => [x.apelido, x.eu, x.treino, x.agua]), [["Ana", false, 2, 0], ["Ana 2", false, 1, 0], ["Ana", true, 0, 1]]);
});
test("sem o código do banco, continua valendo o apelido", () => {
  const p = placarDaSemana([m(1, "Ana", "", textoDoFeito("treino", 2)), m(2, "Bia", "", textoDoFeito("treino", 1))], HOJE, dia);
  assert.deepEqual(p.map((x) => [x.apelido, x.treino]), [["Ana", 2], ["Bia", 1]]);
});
test("o que estava guardado no aparelho antes do código não vira outra pessoa", () => {
  const l = juntaFeitos([m(1, "Bia", "", textoDoFeito("treino", 1))], [m(9, "Bia", "b", textoDoFeito("agua", 1))], HOJE, dia), p = placarDaSemana(l, HOJE, dia);
  assert.equal(p.length, 1); assert.deepEqual([p[0].treino, p[0].agua], [1, 1]); assert.equal(l[1].quem, "b");
});
test("treino juntos: duas Anas que vão contam como duas", () => {
  const l = encontros([m(1, "Bia", "b", textoDoEncontro({ data: "2026-12-30", tipo: "todo" })), m(2, "Ana", "a", textoDoVou("2026-12-30")), m(3, "Ana", "c", textoDoVou("2026-12-30"))], dia);
  assert.deepEqual(l[0].vao.map((x) => x.apelido), ["Bia", "Ana", "Ana 2"]); assert.equal(nomesDe([])({ apelido: "Zé" }), "Zé");
});
test("o texto do aviso diz quem e o quê, e leva ao grupo", () => {
  const a = avisoDoGrupo({ tipo: "junto", apelido: "Ana", sala: "💪 Turma", texto: "📅 Treino juntos: quarta, 30/12, às 07:00 · Pernas" }, "https://x/");
  assert.equal(a.titulo, "Ana marcou um treino"); assert.equal(a.corpo, "quarta, 30/12, às 07:00 · Pernas. Você vai?\nTurma"); assert.match(a.url, /atalho=grupo$/);
  assert.equal(avisoDoGrupo({ tipo: "treino", apelido: "Ana", sala: "💪 Turma" }, "https://x/").titulo, "Ana treinou");
});
function servidor(hora, { semBanco = false } = {}) {
  const pedidos = [], tab = (n) => { const o = { select: () => o, eq: () => o, limit: async () => (semBanco ? { data: null, error: { message: "relation" } } : { data: [], error: null }), maybeSingle: async () => ({ data: n === "avisos_chaves" ? { publica: "p", privada: {} } : null }), then: (f) => Promise.resolve({ data: [], error: null }).then(f) }; return o; };
  const db = { from: tab, rpc: async (n, a) => { pedidos.push([n, a]); return n === "avisos_confere_segredo" ? { data: a.s === "certo" } : { data: [{ user_id: "u", tipo: "treino", apelido: "Ana", sala: "💪 T", texto: "" }], error: null }; } };
  const h = criaHandler({ createClient: () => db, env: () => "x", fetchFn: async () => ({}), agora: () => new Date(`2026-12-28T${hora}:00:00-03:00`) });
  return { pedidos, chama: async (cab, corpo) => { const r = await h(new Request("https://x/avisos", { method: "POST", headers: cab, body: JSON.stringify(corpo) })); return [r.status, await r.json()]; }, le: async () => (await h(new Request("https://x/avisos"))).json() };
}
test("servidor: segredo errado e pedido torto não avisam; de noite também não", async () => {
  const s = servidor("10"); assert.equal((await s.chama({ "x-grupo-segredo": "errado" }, { origem: "msg", id: 1 }))[0], 401);
  for (const x of [{ origem: "msg", id: "1; drop" }, { origem: "outro", id: 1 }, {}]) await s.chama({ "x-grupo-segredo": "certo" }, x);
  assert.equal(s.pedidos.filter((p) => p[0] === "grupo_para_avisar").length, 0);
  await s.chama({ "x-grupo-segredo": "certo" }, { origem: "foto", id: 7 }); assert.deepEqual(s.pedidos.at(-1), ["grupo_para_avisar", { origem: "foto", i: 7 }]);
  const n = servidor("23"); assert.equal((await n.chama({ "x-grupo-segredo": "certo" }, { origem: "msg", id: 1 }))[1].pulou, "noite"); assert.equal(n.pedidos.length, 1);
});
test("servidor: só diz que tem o grupo depois de o banco ter", async () => {
  assert.equal((await servidor("10").le()).grupo, true); assert.equal((await servidor("10", { semBanco: true }).le()).grupo, false);
});
test("o SQL usa o cabeçalho que a função antiga recusa, e nada fica aberto", () => {
  const q = readFileSync(new URL("../supabase/grupo-avisos.sql", import.meta.url), "utf8");
  assert.match(q, /'x-grupo-segredo'/); assert.doesNotMatch(q, /'x-avisos-segredo'/); assert.equal((q.match(/security definer set search_path = ''/g) || []).length, 4);
});
