import test from "node:test";
import assert from "node:assert/strict";
import { faz, someEm, porPessoa, erroDoMomento, semMomentos } from "../js/momentos.js";
import { readFileSync } from "node:fs";

const agora = Date.parse("2026-12-27T12:00:00Z"), ha = (min) => new Date(agora - min * 60000).toISOString(), m = (id, quem, min, o = {}) => ({ id, quem, apelido: `P${quem}`, criado: ha(min), eu: false, ...o });
test("há quanto tempo e quanto falta para sumir", () => {
  assert.equal(faz(ha(0), agora), "agora"); assert.equal(faz(ha(59), agora), "há 59 min"); assert.equal(faz(ha(125), agora), "há 2 h");
  assert.equal(someEm(ha(0), agora), "some em 24 h"); assert.equal(someEm(ha(1410), agora), "some em 30 min"); assert.equal(someEm(ha(1440), agora), "");
});
test("junta por pessoa: eu, depois quem tem foto nova, e o vencido não entra", () => {
  const p = porPessoa([m(1, 1, 50), m(2, 2, 40), m(3, 1, 30), m(4, 3, 20, { eu: true }), m(5, 4, 1500)], new Set([1, 3]), agora);
  assert.deepEqual(p.map((x) => [x.quem, x.novo, x.itens.length]), [[3, false, 1], [2, true, 1], [1, false, 2]]);
});
test("o app funciona antes de o banco ser ligado, e os erros viram frase", () => {
  assert.ok(semMomentos(new Error("Could not find the function public.momentos_lista(s) in the schema cache"))); assert.ok(!semMomentos(new Error("momento_sumiu")));
  assert.match(erroDoMomento(new Error("momentos_demais")), /6 fotos/); assert.match(erroDoMomento(new Error("foto_grande")), /grande/);
});
test("o limite da foto no app cabe no do banco, e as tabelas ficam fechadas", () => {
  const sql = readFileSync(new URL("../supabase/momentos.sql", import.meta.url), "utf8"), js = readFileSync(new URL("../js/momentos.js", import.meta.url), "utf8");
  assert.ok(Number(/MAX_FOTO = (\d+)/.exec(js)[1]) < Number(/between 500 and (\d+)/.exec(sql)[1]));
  for (const t of ["momentos", "momento_reacoes", "momento_denuncias", "bloqueios"]) assert.ok(sql.includes(`alter table public.${t} enable row level security`));
  assert.equal((sql.match(/security definer/g) || []).length, (sql.match(/security definer set search_path = ''/g) || []).length);
});
