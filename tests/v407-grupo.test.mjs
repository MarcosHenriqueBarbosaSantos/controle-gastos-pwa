import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { COMBINADO, textoDoFeito, leFeito, juntaFeitos, placarDaSemana, feitasHoje, parabens, podeParabens, quemFoiHoje } from "../js/grupo.js";
import { erroDoGrupo, erroDoMomento, limpaEspera, poeNaEspera, semInternet, MAX_ESPERA } from "../js/momentos.js";

const le = (p) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8"), dia = (iso) => iso.slice(0, 10), H = "2026-11-14";
const msg = (id, apelido, texto, criado = `${H}T10:00:00`, eu = false) => ({ id, apelido, texto, tipo: "texto", criado, eu });

test("combinado: as três coisas vão e voltam inteiras, e o dia fecha com as três", () => {
  COMBINADO.forEach(([k]) => assert.deepEqual(leFeito(textoDoFeito(k, 2)), { tipo: k, n: 2 }));
  const p = placarDaSemana(COMBINADO.map(([k], i) => msg(i + 1, "Bia", textoDoFeito(k, 1))), H, dia)[0];
  assert.equal(feitasHoje(p), 3); assert.equal(p.agua, 1); assert.equal(quemFoiHoje([{ apelido: "Ana", eu: true, hoje: { treino: true } }]), "Hoje você treinou");
});
test("o placar da semana não encolhe quando a conversa passa de 50 mensagens, e o que foi apagado sai", () => {
  const seg = msg(1, "Bia", textoDoFeito("treino", 1), "2026-11-09T10:00:00"), velho = msg(0, "Bia", textoDoFeito("treino", 5), "2026-11-07T10:00:00"), feito = msg(60, "Léo", textoDoFeito("agua", 1));
  const g = juntaFeitos([velho, seg, feito], [msg(50, "Ana", "oi"), feito, msg(61, "Ana", "tudo?")], H, dia); assert.deepEqual(g.map((m) => m.id), [1, 60]);
  assert.deepEqual(juntaFeitos(g, [msg(50, "Ana", "oi"), msg(61, "Ana", "tudo?")], H, dia).map((m) => m.id), [1]);
  assert.deepEqual(juntaFeitos(g, [], H, dia), []);
});
test("parabéns: só para o feito de hoje de outra pessoa, uma vez", () => {
  const f = msg(5, "Bia", textoDoFeito("treino", 1)); assert.ok(podeParabens(f, [f], H, dia)); assert.ok(!podeParabens(f, [f, msg(6, "Eu", parabens("Bia"), undefined, true)], H, dia));
  assert.ok(!podeParabens({ ...f, eu: true }, [], H, dia)); assert.ok(!podeParabens(msg(7, "Bia", "oi"), [], H, dia)); assert.ok(!podeParabens({ ...f, criado: "2026-11-13T10:00:00" }, [], H, dia));
});
test("todo erro que o servidor manda para o grupo e para as fotos vira frase própria, sem falar em sala", () => {
  const cod = (f) => [...new Set([...le(f).matchAll(/raise exception '(\w+)'/g)].map((m) => m[1]))]; assert.ok(cod("supabase/momentos.sql").length > 8);
  for (const [f, fn] of [["supabase/momentos.sql", erroDoMomento], ["supabase/salas.sql", erroDoGrupo]]) for (const c of cod(f)) { const t = fn(new Error(c)); assert.ok(!/falar com o servidor|_|\bsala\b/i.test(t) && t.length > 10, `${c}: ${t}`); }
  assert.ok(semInternet(new Error("Failed to fetch"))); assert.ok(!semInternet(new Error("devagar")));
});
test("fotos à espera: até 3, por 7 dias, e a mesma foto não entra duas vezes", () => {
  const f = (id, em = 1000) => ({ id, foto: "data:image/jpeg;base64,AA", legenda: "", em }); let l = [];
  for (let i = 0; i < MAX_ESPERA; i++) l = poeNaEspera(l, f(`${i}`), 1000); assert.equal(l.length, 3); assert.equal(poeNaEspera(l, f("x"), 1000), null); assert.equal(poeNaEspera(l, { ...f("1"), legenda: "oi" }, 1000).length, 3);
  assert.deepEqual(limpaEspera(l, 1000 + 8 * 86400000), []); assert.deepEqual(limpaEspera([{ id: "a", foto: "javascript:1", em: 1000 }], 1000), []); assert.deepEqual(limpaEspera("x", 1), []);
});
test("o que o grupo guarda no aparelho fica separado por conta e some ao excluir a conta", () => {
  const l = /SO_DO_APARELHO = \[[^\]]*\]/.exec(le("js/app.js"))[0]; ["cg-grupo-fotos", "cg-grupo-lista", "cg-grupo-placar"].forEach((k) => assert.ok(l.includes(`"${k}"`), k));
});
