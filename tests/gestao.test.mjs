import test from "node:test"; import assert from "node:assert/strict"; import fs from "node:fs";
import { funil, conselhoDoFunil, andamento, linkDeIndicar, erroDaGestao } from "../js/gestao.js";
test("funil: porcentagem só onde faz sentido, sem passar de 100 nem dividir por zero", () => {
  assert.deepEqual(funil({ visitas: 40, contas: 10, toques: 3, assinaram: 2 }).map((x) => [x.n, x.pct]), [[40, null], [10, 25], [3, null], [2, 20]]);
  assert.deepEqual(funil().map((x) => x.pct), [null, null, null, null]); assert.equal(funil({ visitas: 1, contas: 3 })[1].pct, 100);
});
test("conselho: com pouca gente não tira conclusão", () => {
  assert.match(conselhoDoFunil({}), /Ninguém abriu/); assert.match(conselhoDoFunil({ visitas: 5 }), /pouca gente/);
  assert.match(conselhoDoFunil({ visitas: 100, contas: 3 }), /não cria a conta/); assert.match(conselhoDoFunil({ visitas: 100, contas: 30, assinaram: 1 }), /não assinam/); assert.match(conselhoDoFunil({ visitas: 100, contas: 30, assinaram: 6 }), /indo bem/);
});
test("meta: compara com o número real", () => { assert.deepEqual(andamento({ medida: "assinantes", alvo: 100 }, { assinantes: 7 }), { real: 7, alvo: 100, falta: 93, pct: 7 }); assert.equal(andamento({}, {}), null); });
test("o link de quem indica é o que o site entende, e nada de e-mail de gestor no código público", () => {
  assert.equal(linkDeIndicar("ABC123"), "https://meugastos.com.br/site/?p=ABC123");
  assert.ok(!/@(gmail|hotmail|outlook)/.test(fs.readFileSync(new URL("../supabase/gestao.sql", import.meta.url), "utf8")));
  assert.match(erroDaGestao(new Error("sem_permissao")), /não tem acesso/); assert.match(erroDaGestao({ code: "PGRST202" }), /gestao\.sql/);
});
test("banco: toda tabela da gestão é fechada e toda função confere quem é", () => {
  const s = fs.readFileSync(new URL("../supabase/gestao.sql", import.meta.url), "utf8");
  for (const f of s.split("create or replace function public.").slice(1)) { const n = f.match(/^\w+/)[0]; assert.ok(f.includes("set search_path = ''"), n); if (/^gestao_/.test(n) && !["gestao_papel", "gestao_exige"].includes(n)) assert.ok(f.includes("perform public.gestao_exige("), n); }
  for (const t of ["gestores", "parceiros", "parceiro_dias", "gestao_notas"]) assert.ok(s.includes(`alter table public.${t} enable row level security`), t);
});
