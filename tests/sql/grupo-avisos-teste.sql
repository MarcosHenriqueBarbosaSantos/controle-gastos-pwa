-- Avisos do grupo (supabase/grupo-avisos.sql). Rode depois de base, schema, sugestoes, salas, momentos, das tabelas de avisos e de grupo-avisos. Termina com "GRUPO-AVISOS CERTO".
\set ON_ERROR_STOP on
\set VERBOSITY terse
insert into auth.users (email) values ('ana@x.com'), ('ana2@x.com'), ('bia@x.com'), ('caio@x.com');
create table t.g (id uuid, cod text); grant all on t.g to authenticated;
create function t.n(q text) returns bigint language plpgsql security definer as $$ declare r bigint; begin execute q into r; return r; end $$;
create function t.envia(x text) returns void language sql as $$ select public.sala_msg_enviar((select id from t.g), x) $$;
create function t.velha() returns void language sql security definer as $$ update public.sala_mensagens set criado = criado - interval '3 seconds' $$;
create function t.pedidos() returns bigint language sql security definer as $$ select count(*) from net.pedidos $$;
create function t.avisa() returns bigint language sql security definer as $$ select count(*) from public.grupo_para_avisar((select body->>'origem' from net.pedidos order by n desc limit 1), (select (body->>'id')::bigint from net.pedidos order by n desc limit 1)) $$;
create function t.liga(e text) returns void language sql security definer as $$ insert into public.preferencias (user_id, dados) values (t.id(e), '{"avisos":{"grupo":true}}') on conflict (user_id) do update set dados = excluded.dados;
  insert into public.avisos_push (user_id, endpoint, p256dh, auth) values (t.id(e), 'https://x/' || e, 'k', 'a') $$;
set role authenticated;
select t.como('ana@x.com'); insert into t.g select (j->>'id')::uuid, j->>'codigo' from (select public.sala_criar('💪 Turma', 'Ana') j) x;
select t.como('ana2@x.com'); select public.sala_entrar_codigo((select cod from t.g), 'Ana');
select t.como('bia@x.com'); select public.sala_entrar_codigo((select cod from t.g), 'Bia');
select t.falha($$select count(*) from public.sala_avisos$$, 'permission denied', 'a tabela não é lida direto');
select t.falha($$select * from public.grupo_para_avisar('msg', 1)$$, 'permission denied', 'só o servidor pergunta quem avisar');
select t.falha($$select * from public.grupo_quer_aviso((select id from t.g), t.id('ana@x.com'))$$, 'permission denied', 'ninguém vê quem ligou o aviso');
select t.como('ana@x.com'); select t.envia('🏋️ Treinei · 1º treino da semana');
select t.confere(t.pedidos() = 0, 'ninguém ligou: nada sai');
select t.liga('bia@x.com'); select t.velha(); select t.envia('oi, gente'); select t.velha(); select t.envia('💧 Bebi água hoje · 1º dia da semana');
select t.confere(t.pedidos() = 0, 'conversa e água não avisam');
select t.velha(); select t.envia('🏋️ Treinei: Pernas · 40 min · Agachamento livre 3x10 · 2º treino da semana');
select t.confere(t.pedidos() = 1 and t.avisa() = 1, 'treino avisa a Bia, e só ela');
select t.confere(t.avisa() = 0, 'o mesmo aviso não sai duas vezes');
select t.velha(); select t.envia('🍽️ Receita: Cuscuz'); select t.confere(t.pedidos() = 2 and t.avisa() = 0, 'segundo aviso na mesma hora não sai');
select t.adm($$update public.sala_avisos set quando = now() - interval '6 minutes'$$);
select t.velha(); select t.envia('📅 Treino juntos: segunda, 04/01 · Pernas'); select t.confere(t.avisa() = 1, 'treino marcado avisa antes de uma hora');
select t.adm($$update public.sala_avisos set quando = now() - interval '2 hours'$$);
select public.momento_postar((select id from t.g), 'data:image/jpeg;base64,/9j/' || repeat('A', 800), 'cuscuz'); select t.confere(t.pedidos() = 4 and t.avisa() = 1, 'foto avisa');
select t.adm($$update public.sala_avisos set quando = now() - interval '2 hours'$$);
select t.adm($$insert into public.bloqueios (user_id, bloqueado) values (t.id('bia@x.com'), t.id('ana@x.com'))$$);
select t.velha(); select t.envia('🏋️ Treinei · 3º treino da semana'); select t.confere(t.pedidos() = 4, 'quem bloqueou não recebe'); select t.adm('delete from public.bloqueios');
select t.como('bia@x.com'); select t.envia('🏋️ Treinei · 1º treino da semana'); select t.confere(t.pedidos() = 4, 'quem postou não recebe o próprio aviso');
select t.como('ana2@x.com'); select t.envia('🏋️ Treinei · 1º treino da semana');
create temp table j as select x from json_array_elements(public.sala_msgs((select id from t.g))) x;
select t.confere((select count(distinct x->>'quem') from j where x->>'apelido' = 'Ana') = 2 and (select count(distinct x->>'quem') from j) = 3, 'as duas Anas têm códigos diferentes');
select t.confere(not exists (select 1 from j where x::text like '%' || t.id('ana@x.com')::text || '%'), 'o número da conta não aparece');
select t.adm('alter table net.pedidos rename to sumiu'); select t.velha(); select t.envia('🏋️ Treinei · 2º treino da semana');
select t.confere(t.n('select count(*) from public.sala_mensagens') = 10, 'com o envio quebrado, a mensagem entra do mesmo jeito');
select t.como('caio@x.com'); select t.falha($$select public.sala_msgs((select id from t.g))$$, 'fora_da_sala', 'de fora não lê');
\echo GRUPO-AVISOS CERTO
