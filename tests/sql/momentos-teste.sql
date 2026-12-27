-- Momentos do grupo (supabase/momentos.sql). Rode depois de base.sql, sugestoes.sql, salas.sql e momentos.sql. Termina com "MOMENTOS CERTO".
\set ON_ERROR_STOP on
\set VERBOSITY terse
insert into auth.users (email) values ('ana@x.com'), ('bia@x.com'), ('caio@x.com'), ('davi@x.com');
create function t.foto() returns text language sql as $$ select 'data:image/jpeg;base64,/9j/' || repeat('A', 800) $$;
create table t.g (id uuid, cod text); grant all on t.g to authenticated;
create function t.n(q text) returns bigint language plpgsql security definer as $$ declare r bigint; begin execute q into r; return r; end $$;
create function t.lista() returns json language sql as $$ select public.momentos_lista((select id from t.g)) $$;
create function t.m(i int) returns bigint language sql as $$ select (t.lista() -> i ->> 'id')::bigint $$;
set role authenticated;

select t.como('ana@x.com');
insert into t.g select (j->>'id')::uuid, j->>'codigo' from (select public.sala_criar('💪 Turma', 'Ana') j) x;
select t.falha($$select count(*) from public.momentos$$, 'permission denied', 'a tabela não é lida direto');
select t.falha($$select count(*) from public.momento_denuncias$$, 'permission denied', 'as denúncias não são lidas direto');
select t.falha($$select count(*) from public.bloqueios$$, 'permission denied', 'os bloqueios não são lidos direto');
select t.falha($$select public.momentos_limpa()$$, 'permission denied', 'a limpeza não é chamada pelo app');
select t.falha($$select public.momento_visivel(1, t.id('ana@x.com'))$$, 'permission denied', 'a regra interna não é chamada pelo app');
select t.falha($$select public.momento_postar((select id from t.g), 'data:image/svg+xml;base64,' || repeat('A', 800))$$, 'foto_invalida', 'só JPEG');
select t.falha($$select public.momento_postar((select id from t.g), t.foto() || '"><script>')$$, 'foto_invalida', 'código no lugar da foto é recusado');
select t.falha($$select public.momento_postar((select id from t.g), t.foto() || repeat('A', 300000))$$, 'foto_grande', 'foto grande é recusada');
select t.falha($$select public.momento_postar((select id from t.g), t.foto(), repeat('a', 121))$$, 'longa', 'legenda longa é recusada');
select public.momento_postar((select id from t.g), t.foto(), ' Cuscuz ');
select t.confere(t.lista() -> 0 ->> 'legenda' = 'Cuscuz' and (t.lista() -> 0 ->> 'eu')::boolean and t.lista()::text not like '%/9j/%', 'a Ana postou, e a lista vem sem a foto');
select t.confere(t.lista()::text not like '%' || t.id('ana@x.com')::text || '%', 'a lista não mostra o número da conta');
select t.falha($$select public.momento_denunciar(t.m(0), 'outro')$$, 'momento_seu', 'não denuncio a mim');
select t.falha($$select public.momento_bloquear(t.m(0))$$, 'momento_seu', 'não bloqueio a mim');
create temp table m1 as select t.m(0) as id; grant all on m1 to authenticated;

select t.como('davi@x.com');
select t.falha($$select t.lista()$$, 'fora_da_sala', 'de fora não vê a lista');
select t.falha($$select public.momento_foto((select id from m1))$$, 'momento_sumiu', 'de fora não abre a foto pelo número');
select t.falha($$select public.momento_reagir((select id from m1), 'forca')$$, 'momento_sumiu', 'de fora não reage');
select t.falha($$select public.momento_denunciar((select id from m1), 'outro')$$, 'momento_sumiu', 'de fora não denuncia');
select t.falha($$select public.momento_bloquear((select id from m1))$$, 'momento_sumiu', 'de fora não descobre quem postou');
select t.falha($$select public.momento_postar((select id from t.g), t.foto())$$, 'fora_da_sala', 'de fora não posta');
select public.momento_apagar((select id from m1));
select t.confere(t.n('select count(*) from public.momentos') = 1, 'de fora não apaga');
select public.sala_entrar((select id from (select (x->>'id')::uuid id from json_array_elements(public.salas_lista()) x limit 1) z), 'Davi');
select t.falha($$select public.momento_postar((select (x->>'id')::uuid from json_array_elements(public.salas_lista()) x where (x->>'entrei')::boolean), t.foto())$$, 'fora_da_sala', 'em sala aberta não tem foto');

select t.como('bia@x.com'); select public.sala_entrar_codigo((select cod from t.g), 'Bia');
select t.confere(public.momento_foto(t.m(0)) = t.foto() and not (t.lista() -> 0 ->> 'pode_apagar')::boolean, 'a Bia vê a foto e não pode apagar');
select public.momento_reagir(t.m(0), 'forca'); select public.momento_reagir(t.m(0), 'palmas');
select t.confere((t.lista() -> 0 ->> 'palmas')::int = 1 and (t.lista() -> 0 ->> 'forca')::int = 0 and t.lista() -> 0 ->> 'minha' = 'palmas', 'uma reação por pessoa');
select public.momento_reagir(t.m(0)); select t.confere((t.lista() -> 0 ->> 'palmas')::int = 0, 'tira a reação');
select t.falha($$select public.momento_reagir(t.m(0), 'x')$$, 'reacao_invalida', 'reação que não existe');
select public.momento_apagar(t.m(0)); select t.confere(json_array_length(t.lista()) = 1, 'a Bia não apaga o da Ana');
select public.momento_postar((select id from t.g), t.foto(), 'Treino'), public.sala_msg_enviar((select id from t.g), 'oi');

-- denúncia
select t.como('caio@x.com'); select public.sala_entrar_codigo((select cod from t.g), 'Caio');
select t.falha($$select public.momento_denunciar(t.m(0), 'xx')$$, 'motivo_invalido', 'motivo que não existe');
select public.momento_denunciar(t.m(0), 'improprio');
select t.confere(json_array_length(t.lista()) = 1, 'some na hora para quem denunciou');
select t.falha($$select public.momento_foto((select id from m1))$$, 'momento_sumiu', 'denunciada, não abre mais para quem denunciou');
select t.confere(t.n('select count(*) from public.sugestoes where tela = ''momentos''') = 1, 'a denúncia chega a quem cuida do app');
select t.como('bia@x.com'); select t.confere(json_array_length(t.lista()) = 2, 'com 1 denúncia, os outros ainda veem');
select public.momento_denunciar(t.m(0), 'ofensa');
select t.como('ana@x.com'); select t.confere(json_array_length(t.lista()) = 1, 'com 2 denúncias, some para todos');
select public.momento_apagar((select id from m1)); select t.confere(t.n('select count(*) from public.momentos where apagado') = 1, 'apagar a denunciada não some com a prova');

-- bloqueio
select t.como('caio@x.com'); select t.confere(json_array_length(public.sala_msgs((select id from t.g))) = 1, 'antes do bloqueio lê a mensagem');
select public.momento_postar((select id from t.g), t.foto()); select public.momento_bloquear(t.m(0));
select t.confere(json_array_length(t.lista()) = 1 and (t.lista() -> 0 ->> 'eu')::boolean, 'não vejo mais os momentos de quem bloqueei');
select t.confere(json_array_length(public.sala_msgs((select id from t.g))) = 0, 'nem as mensagens');
select t.confere(public.bloqueios_lista() -> 0 ->> 'apelido' = 'Bia', 'a lista de bloqueados mostra o apelido');
select t.como('bia@x.com'); select t.confere(json_array_length(t.lista()) = 1, 'quem foi bloqueado não vê os meus');
select t.confere(json_array_length(public.bloqueios_lista()) = 0, 'e não descobre pela lista dele');
select public.bloqueio_tirar(1); select t.confere(t.n('select count(*) from public.bloqueios') = 1, 'nem tira o bloqueio');
select t.como('caio@x.com'); select public.bloqueio_tirar((public.bloqueios_lista() -> 0 ->> 'id')::bigint); select t.confere(json_array_length(t.lista()) = 2, 'desbloquear devolve');

-- quem criou o grupo modera; quem sai leva as fotos
select t.como('ana@x.com'); select public.momento_apagar(t.m(0)); select t.confere(json_array_length(t.lista()) = 1, 'quem criou o grupo apaga a de outra pessoa');
select t.como('caio@x.com'); select public.sala_sair((select id from t.g));
select t.como('ana@x.com'); select t.confere(json_array_length(t.lista()) = 0, 'quem sai do grupo leva as suas');

-- limite e prazo
select public.momento_postar((select id from t.g), t.foto()) from generate_series(1, 5);
select t.falha($$select public.momento_postar((select id from t.g), t.foto())$$, 'momentos_demais', 'no máximo 6 em 24 horas, contando a apagada pela denúncia');
select t.adm($$update public.momentos set criado = now() - interval '25 hours'$$);
select t.confere(json_array_length(t.lista()) = 0, 'depois de 24 horas ninguém vê, mesmo antes da limpeza');
select t.adm($$select public.momentos_limpa()$$); select t.confere(t.n('select count(*) from public.momentos') = 1, 'a limpeza apaga tudo, menos a denunciada');
select t.adm($$update public.momentos set criado = now() - interval '8 days'$$); select t.adm($$select public.momentos_limpa()$$);
select t.confere(t.n('select count(*) from public.momentos') = 0 and t.n('select count(*) from public.momento_denuncias') = 0, 'a denunciada sai em 7 dias');
reset role;
select t.confere(not has_function_privilege('anon', p.oid, 'execute'), 'sem conta não chama ' || p.proname) from pg_proc p where p.pronamespace = 'public'::regnamespace and (p.proname like 'momento%' or p.proname like 'bloqueio%');
-- excluir a conta leva tudo
insert into public.momentos (sala_id, user_id, foto) select id, t.id('ana@x.com'), t.foto() from t.g; delete from auth.users where email = 'ana@x.com';
select t.confere((select count(*) from public.momentos) = 0, 'excluir a conta apaga as fotos');
select 'MOMENTOS CERTO' as resultado;
