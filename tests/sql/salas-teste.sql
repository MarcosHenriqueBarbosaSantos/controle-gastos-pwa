-- Comunidade: salas abertas, salas privadas por código, texto e áudio curto (supabase/salas.sql).
-- Rode depois de tests/sql/base.sql e de supabase/salas.sql. Termina com "SALAS CERTO".
\set ON_ERROR_STOP on
\set VERBOSITY terse
insert into auth.users (email) values ('ana@x.com'), ('bia@x.com'), ('caio@x.com');
-- passa o tempo para os limites de velocidade não atrapalharem o teste
create function t.passa() returns void language sql security definer as $$ update public.sala_mensagens set criado = criado - interval '2 minutes' $$;
create function t.total() returns bigint language sql security definer as $$ select count(*) from public.salas $$;
create function t.sala(n text) returns uuid language sql security definer as $$ select id from public.salas where nome = n $$;
set role authenticated;

select t.como('ana@x.com');
select t.confere(json_array_length(public.salas_lista()) = 12, 'as 12 salas abertas já existem');
select t.confere((select count(*) from json_array_elements(public.salas_lista()) x where (x->>'entrei')::boolean) = 0, 'ninguém entrou em nada ainda');
select t.falha($$select count(*) from public.salas$$, 'permission denied', 'a tabela de salas não é lida direto');
select t.falha($$select count(*) from public.sala_mensagens$$, 'permission denied', 'as mensagens não são lidas direto');
select t.falha($$select public.sala_msgs(t.sala('Uber SP'))$$, 'fora_da_sala', 'sem entrar na sala não lê');
select t.falha($$select public.sala_msg_enviar(t.sala('Uber SP'), 'oi')$$, 'fora_da_sala', 'sem entrar na sala não escreve');
select t.falha($$select public.sala_entrar(t.sala('Uber SP'), '  ')$$, 'sem_apelido', 'precisa de apelido');
select t.falha($$select public.sala_entrar(gen_random_uuid(), 'Ana')$$, 'sala_nao_existe', 'sala que não existe');
select t.confere(public.sala_entrar(t.sala('Uber SP'), 'Ana Uber') ->> 'nome' = 'Uber SP', 'Ana entra na Uber SP');
select t.falha($$select public.sala_msg_enviar(t.sala('Uber SP'), '   ')$$, 'vazia', 'mensagem vazia é recusada');
select t.falha($$select public.sala_msg_enviar(t.sala('Uber SP'), repeat('a', 281))$$, 'longa', 'mensagem longa é recusada');
select t.confere((public.sala_msg_enviar(t.sala('Uber SP'), 'Tietê com dinâmico agora') ->> 'eu')::boolean, 'Ana manda texto');
select t.falha($$select public.sala_msg_enviar(t.sala('Uber SP'), 'outra logo')$$, 'devagar', 'duas mensagens em 2 segundos: devagar');

select t.como('bia@x.com');
select t.falha($$select public.sala_msgs(t.sala('Uber SP'))$$, 'fora_da_sala', 'Bia ainda não entrou, não lê');
select public.sala_entrar(t.sala('Uber SP'), 'Bia');
select t.confere(json_array_length(public.sala_msgs(t.sala('Uber SP'))) = 1, 'Bia lê a mensagem da Ana');
select t.confere((public.sala_msgs(t.sala('Uber SP')) -> 0 ->> 'apelido') = 'Ana Uber' and not (public.sala_msgs(t.sala('Uber SP')) -> 0 ->> 'eu')::boolean, 'o apelido aparece, e não é "eu"');
select t.confere(not (public.sala_msgs(t.sala('Uber SP')) -> 0 ->> 'pode_apagar')::boolean, 'Bia não pode apagar a mensagem da Ana');
select t.confere((select (x->>'pessoas')::int from json_array_elements(public.salas_lista()) x where x->>'nome' = 'Uber SP') = 2, 'a lista conta 2 pessoas na Uber SP');
select t.confere(json_array_length(public.sala_msgs(t.sala('Uber SP'), (select max(id) from (select (e->>'id')::bigint as id from json_array_elements(public.sala_msgs(t.sala('Uber SP'))) e) z))) = 0, 'buscar só as novas devolve vazio');

-- apagar
select public.sala_msg_apagar((public.sala_msgs(t.sala('Uber SP')) -> 0 ->> 'id')::bigint);
select t.como('ana@x.com');
select t.confere(json_array_length(public.sala_msgs(t.sala('Uber SP'))) = 1, 'a Bia não conseguiu apagar a mensagem da Ana');
select public.sala_msg_apagar((public.sala_msgs(t.sala('Uber SP')) -> 0 ->> 'id')::bigint);
select t.confere(json_array_length(public.sala_msgs(t.sala('Uber SP'))) = 0, 'a Ana apagou a própria mensagem');

-- sala privada
select t.passa();
select t.falha($$select public.sala_criar('', 'Ana')$$, 'sem_nome', 'sala privada precisa de nome');
create temp table priv as select public.sala_criar('Os amigos', 'Ana') as j;
grant all on priv to authenticated;
select t.confere(char_length((select j ->> 'codigo' from priv)) = 6, 'o código tem 6 letras');
select t.falha($$select public.sala_entrar((select (j->>'id')::uuid from priv), 'Intruso')$$, 'sala_nao_existe', 'sala privada não se abre pelo número');
select t.confere((select (x->>'dono')::boolean from json_array_elements(public.salas_lista()) x where x->>'nome' = 'Os amigos'), 'a Ana é a dona da sala privada');
select t.confere(public.sala_msg_enviar((select (j->>'id')::uuid from priv), 'só nós') ->> 'texto' = 'só nós', 'Ana escreve na sala privada');

select t.como('caio@x.com');
select t.confere(json_array_length(public.salas_lista()) = 12, 'o Caio não vê a sala privada na lista');
select t.falha($$select public.sala_entrar_codigo('ZZZZZZ', 'Caio')$$, 'codigo_invalido', 'código errado é recusado');
select t.falha($$select public.sala_msgs((select (j->>'id')::uuid from priv))$$, 'fora_da_sala', 'o Caio não lê a sala privada');

select t.como('bia@x.com');
select t.confere(public.sala_entrar_codigo(lower((select j ->> 'codigo' from priv)), 'Bia') ->> 'nome' = 'Os amigos', 'a Bia entra com o código, até em minúscula');
select t.confere(json_array_length(public.sala_msgs((select (j->>'id')::uuid from priv))) = 1, 'a Bia lê a conversa privada');
select t.confere(json_array_length(public.salas_lista()) = 13, 'a Bia vê a sala privada na lista');

-- áudio curto
select t.passa();
select t.falha($$select public.sala_audio_enviar(t.sala('Uber SP'), 'oi', 5)$$, 'audio_invalido', 'áudio que não é áudio');
select t.falha($$select public.sala_audio_enviar(t.sala('Uber SP'), 'data:audio/webm;base64,' || repeat('A', 200), 25)$$, 'audio_duracao', 'áudio acima de 20 segundos');
select t.falha($$select public.sala_audio_enviar(t.sala('Uber SP'), 'data:audio/webm;base64,' || repeat('A', 420001), 10)$$, 'audio_grande', 'áudio pesado demais');
select t.confere(public.sala_audio_enviar(t.sala('Uber SP'), 'data:audio/webm;base64,' || repeat('A', 200), 7) ->> 'tipo' = 'audio', 'Bia manda um áudio de 7 segundos');
select t.falha($$select public.sala_audio_enviar(t.sala('Uber SP'), 'data:audio/webm;base64,' || repeat('A', 200), 7)$$, 'devagar', 'dois áudios em 5 segundos: devagar');
select t.confere(not ((public.sala_msgs(t.sala('Uber SP'))::jsonb -> 0) ? 'audio'), 'a lista de mensagens não carrega o áudio em si');
create temp table aud as select (public.sala_msgs(t.sala('Uber SP')) -> 0 ->> 'id')::bigint as id;
grant all on aud to authenticated;
select t.confere(public.sala_audio((select id from aud)) like 'data:audio/webm%', 'quem está na sala pega o áudio');
select t.como('caio@x.com');
select t.falha($$select public.sala_audio((select id from aud))$$, 'fora_da_sala', 'quem não está na sala não pega o áudio');
select public.sala_entrar(t.sala('Uber SP'), 'Caio');
select t.confere(public.sala_audio((select id from aud)) is not null, 'depois de entrar, o Caio pega o áudio');

-- áudios velhos somem quando chega outro
select t.adm($$update public.sala_mensagens set criado = now() - interval '4 days' where tipo = 'audio'$$);
select public.sala_audio_enviar(t.sala('Uber SP'), 'data:audio/webm;base64,' || repeat('B', 200), 3);
select t.falha($$select public.sala_audio((select id from aud))$$, 'audio_sumiu', 'o áudio de 4 dias foi apagado');

-- sair e limite de salas
select t.como('ana@x.com');
select public.sala_sair((select (j->>'id')::uuid from priv));
select t.como('bia@x.com');
select public.sala_sair((select (j->>'id')::uuid from priv));
select t.confere(json_array_length(public.salas_lista()) = 12, 'sala privada sem ninguém some da lista');
select t.confere(t.total() = 12, 'a sala privada vazia foi apagada de vez');
select public.sala_criar('S1', 'Bia'); select public.sala_criar('S2', 'Bia'); select public.sala_criar('S3', 'Bia'); select public.sala_criar('S4', 'Bia'); select public.sala_criar('S5', 'Bia');
select t.falha($$select public.sala_criar('S6', 'Bia')$$, 'salas_demais', 'no máximo 5 salas privadas por pessoa');

reset role;
select 'SALAS CERTO' as resultado;
