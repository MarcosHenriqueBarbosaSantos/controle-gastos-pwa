// A jornada compartilhada (v369) ligada ao app: o que o app.js, o sw.js, a loja de dados e o SQL precisam ter.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

const ler = (f) => fs.readFileSync(new URL("../" + f, import.meta.url), "utf8");
const app = ler("js/app.js"), sw = ler("sw.js"), sql = ler("supabase/jornada-nuvem.sql"), store = ler("js/store.js"), cfg = ler("js/config.js"), nov = ler("js/novidades.js");

test("a versão 369 está em todo lugar e o módulo novo está na lista do sw.js", () => {
  assert.match(cfg, /APP_VERSAO = "369"/); assert.match(sw, /meus-gastos-v369/); assert.match(sw, /"js\/jornada-nuvem\.js"/);
  assert.match(nov, /NOVIDADES = \[\s*\{ versao: "369"/);
  assert.ok(fs.existsSync(new URL("../js/jornada-nuvem.js", import.meta.url)));
});
test("a loja de dados da conta de verdade conversa com as duas funções do banco; a demonstração não tem nuvem", () => {
  assert.match(store, /jornadaLer\(\) \{ return ok\(await client\.rpc\("jornada_ler"\)\)/);
  assert.match(store, /jornadaEnviar\(ev\) \{ return ok\(await client\.rpc\("jornada_enviar", \{ ev \}\)\)/);
  const local = store.slice(store.indexOf("export function createLocalStore"));
  assert.ok(!/jornadaLer|jornadaEnviar/.test(local), "o modo demonstração não pode falar com a nuvem");
  assert.match(store, /\n    chave,/, "a fila expõe a chave da pessoa (a cópia da jornada é por pessoa)");
});
test("o app só liga a nuvem na conta de verdade e desliga ao sair", () => {
  assert.match(app, /if \(store\?\.kind !== "supabase" \|\| !store\.jornadaLer \|\| !store\.chave\) return;/);
  assert.match(app, /nuvemLiga\(store\);/);
  assert.match(app, /nuvemDesliga\(\); S\.store = null;/);
});
test("toda mudança na jornada passa pelo gravaMot, que manda os eventos (e não faz nada com a nuvem desligada)", () => {
  assert.match(app, /if \(S\.nuvem && !nuvemAplicando\) \{ try \{ S\.nuvem\.mudou\(/);
  const quem = app.match(/ativo: \{ ini/g) || [];
  assert.equal(quem.length, 1, "só o iniciarJornada cria a jornada, e passa pelo gravaMot");
  const diretos = app.match(/S\.prefs\.motorista = \{ \.\.\.\(S\.prefs\.motorista \|\| \{\}\), usa: true, ativo/g) || [];
  assert.equal(diretos.length, 2, "só o gravaMot e a ponte da nuvem escrevem a jornada em S.prefs");
});
test("o turno nasce com o código da jornada (celular e tablet nunca fazem dois turnos), nos dois caminhos de encerrar", () => {
  assert.match(app, /turnoDaJornada\(a, \{ id: a\.id \|\| crypto\.randomUUID\(\)/);
  assert.match(app, /const turno = \{ id: m\.ativo\.id \|\| crypto\.randomUUID\(\)/);
});
test("o formulário de encerrar reserva o encerramento ANTES de lançar o ganho", () => {
  const i = app.indexOf("reservaEncerrar(m.ativo.id"), j = app.indexOf("criados = await S.store.addLancamentos(rows)", i);
  assert.ok(i > 0 && j > i, "a reserva vem antes de lançar no extrato");
  assert.match(app.slice(i, i + 400), /ja_encerrada/);
});
test("a consulta periódica para quando o app está escondido e dá mais espaço se a internet falha", () => {
  const f = app.slice(app.indexOf("function nuvemAgenda()"), app.indexOf("function nuvemAgenda()") + 520);
  assert.match(f, /document\.hidden\) return/); assert.match(f, /nuvemFalhas >= 3 \? 30000 : 8000/);
  assert.match(app, /visibilitychange", \(\) => \{ if \(document\.hidden\) \{ clearTimeout\(nuvemTimer\)/);
  assert.match(app, /addEventListener\("online", \(\) => \{ if \(S\.nuvem\) nuvemSync\(true\)/);
  assert.match(app, /addEventListener\("focus", \(\) => \{ if \(S\.nuvem && !document\.hidden\) nuvemSync\(true\)/);
});
test("a tela não é redesenhada no meio de um quadro aberto ou de um campo sendo digitado", () => {
  const f = app.slice(app.indexOf("const nuvemOcupada"), app.indexOf("const nuvemOcupada") + 320);
  assert.match(f, /dialog\[open\]/); assert.match(f, /INPUT\|TEXTAREA\|SELECT/);
});
test("sem o SQL no banco, a nuvem se desliga e o app segue local", () => {
  assert.match(app, /if \(r\.indisponivel\) \{[^}]*nuvemDesliga\(\)/);
});
test("o SQL é seguro de rodar duas vezes e só dá acesso à própria pessoa", () => {
  assert.match(sql, /create table if not exists public\.jornada_eventos/);
  assert.match(sql, /alter table public\.jornada_eventos enable row level security/);
  assert.match(sql, /create policy jornada_eventos_le_so_os_meus on public\.jornada_eventos for select to authenticated using \(user_id = \(select auth\.uid\(\)\)\)/);
  assert.match(sql, /drop policy if exists jornada_eventos_le_so_os_meus/);
  assert.match(sql, /revoke all on public\.jornada_eventos from public, anon, authenticated/);
  assert.match(sql, /grant select on public\.jornada_eventos to authenticated/);
  assert.ok(!/grant (insert|update|delete)/i.test(sql), "ninguém grava direto na tabela");
  assert.match(sql, /create unique index if not exists jornada_eventos_um_fim[^;]*where tipo in \('encerrar', 'descartar'\)/);
  assert.match(sql, /create index if not exists jornada_eventos_user_jornada/);
  assert.ok(!/drop table|truncate|drop column/i.test(sql), "não apaga tabela nem coluna");
  for (const f of ["jornada_enviar(ev json)", "jornada_ler()"]) { assert.match(sql, new RegExp(`create or replace function public\\.${f.replace(/[()]/g, "\\$&")}`)); }
  assert.equal((sql.match(/security definer set search_path = ''/g) || []).length, 2, "as duas funções rodam com o login de quem chama e caminho de busca fechado");
  assert.equal((sql.match(/\(select auth\.uid\(\)\)/g) || []).length >= 3, true);
  assert.match(sql, /revoke all on function public\.jornada_enviar\(json\) from public, anon/);
  assert.match(sql, /grant execute on function public\.jornada_enviar\(json\) to authenticated/);
  assert.ok(!/create table(?! if not exists)/i.test(sql), "toda tabela com if not exists");
  assert.match(sql, /delete from public\.jornada_eventos d where d\.user_id = eu/, "a limpeza só mexe nas linhas da própria pessoa");
  assert.equal((sql.match(/delete from/g) || []).length, 1, "só há uma limpeza");
});
test("o SQL aceita um encerramento por jornada e por reabertura, e avisa o segundo", () => {
  assert.match(sql, /exception when unique_violation then/); assert.match(sql, /'ja_encerrada'/); assert.match(sql, /'repetido'/); assert.match(sql, /'invalido'/);
  assert.match(sql, /ciclo\s+integer not null default 0/);
});
test("nada de dado pessoal novo: o evento só leva horários, valores anotados e o nome do aparelho", async () => {
  const { eventosDaMudanca } = await import("../js/jornada-nuvem.js");
  const e = eventosDaMudanca(null, { ini: 1e12, parcial: 0, antes: ["l1"], pausado: 0, pausaIni: null, categoria: "UberX", odoIni: 100 }, { agora: 1e12, uuid: () => "00000000-0000-4000-8000-000000000001", estado: { jornadas: {} }, disp: "ab12cd34", rotulo: "tablet" });
  const texto = JSON.stringify(e);
  assert.ok(!/@|email|nome|cpf|telefone|latitude|longitude/i.test(texto));
  assert.deepEqual(Object.keys(e[0].dados).sort(), ["base", "disp", "ini", "pausado", "rotulo"]);
});
