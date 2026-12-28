-- Área de gestão (supabase/gestao.sql). Rode depois de base, schema, acesso, sugestoes, erros, uso e gestao. Termina com "GESTAO CERTO".
\set ON_ERROR_STOP on
\set VERBOSITY terse
insert into auth.users (email) values ('dona@x.com'), ('ajuda@x.com'), ('influ@x.com'), ('outro@x.com'), ('c1@x.com'), ('c2@x.com'), ('c3@x.com');
insert into public.gestores values ('dona@x.com', 'dono');
insert into public.preferencias (user_id, dados) select id, '{"parceiro":"INFLU1"}' from auth.users where email in ('c1@x.com', 'c2@x.com', 'c3@x.com');
update public.acessos set origem = 'hotmart', ate = current_date + 300 where email = 'c1@x.com';
update public.acessos set origem = 'hotmart', status = 'reembolsado' where email = 'c2@x.com';
insert into public.acessos (email, origem) values ('direto@x.com', 'hotmart');
insert into public.acesso_eventos (evento, email, parceiro) values ('PURCHASE_APPROVED', 'direto@x.com', 'INFLU1'), ('PURCHASE_APPROVED', 'c1@x.com', 'INFLU1');
insert into public.sugestoes (user_id, email, texto) select id, email, 'texto secreto de ' || email from auth.users where email in ('c1@x.com', 'c3@x.com', 'outro@x.com');
set role authenticated;
select t.como('outro@x.com');
select t.confere(public.painel_meu()::text = '{"papel" : null, "parceiro" : null}', 'pessoa comum não tem painel');
select t.falha(format('select public.%s', f), 'sem_permissao', 'pessoa comum: ' || f) from unnest(array['gestao_resumo()', 'gestao_pedidos()', 'gestao_parceiros()', 'gestao_notas_lista()', 'gestao_equipe()', 'parceiro_painel()',
  'gestao_equipe_mudar(''outro@x.com'', true)', 'gestao_parceiro_salvar(''ABCD1'', ''Eu'')', 'gestao_nota_salvar(null, ''{"tipo":"ideia","titulo":"oi"}'')', 'gestao_nota_apagar(gen_random_uuid())', 'gestao_responder(gen_random_uuid(), ''feita'')']) f;
select t.falha('select * from public.' || x, 'permission denied', 'tabela fechada: ' || x) from unnest(array['gestores', 'parceiros', 'parceiro_dias', 'gestao_notas']) x;
select t.falha($$select public.parceiro_numeros('INFLU1')$$, 'permission denied', 'conta interna fechada');
select t.falha($$select public.gestao_papel()$$, 'permission denied', 'papel interno fechado');
update public.sugestoes set para_parceiro = true;
select t.confere((select count(*) = 0 from public.sugestoes where para_parceiro), 'a pessoa não libera o próprio texto');
select t.como('dona@x.com');
select public.gestao_parceiro_salvar('INFLU1', 'Influ', 'Influ@X.com', 'influenciador');
select public.gestao_equipe_mudar('ajuda@x.com', true);
select t.confere(json_array_length(public.gestao_equipe()) = 2, 'dona inclui na equipe');
select public.gestao_equipe_mudar('dona@x.com', false);
select t.confere(json_array_length(public.gestao_equipe()) = 2, 'dona nunca sai por engano');
reset role; grant usage on schema t to anon; set role anon; select set_config('request.jwt.claims', '', false);
select public.parceiro_conta('INFLU1', 'visita'), public.parceiro_conta('INFLU1', 'visita'), public.parceiro_conta('INFLU1', 'toque'), public.parceiro_conta('NAOEXISTE', 'visita'), public.parceiro_conta('INFLU1', 'x');
select t.falha('select public.painel_meu()', 'permission denied', 'sem conta não abre painel');
reset role; set role authenticated;
select t.como('ajuda@x.com');
select t.falha('select public.gestao_equipe()', 'sem_permissao', 'gestor não muda a equipe');
select t.falha($$select public.gestao_equipe_mudar('outro@x.com', true)$$, 'sem_permissao', 'gestor não inclui ninguém');
select t.confere((public.gestao_resumo() ->> 'assinantes')::int = 2 and (public.gestao_resumo() ->> 'pedidos')::int = 3, 'gestor vê os números');
select t.confere(public.gestao_parceiros() -> 0 ->> 'email' = 'influ@x.com', 'e-mail do parceiro em minúsculas');
select t.confere((n ->> 'visitas')::int = 2 and (n ->> 'toques')::int = 1 and (n ->> 'contas')::int = 3 and (n ->> 'assinaram')::int = 2 and (n ->> 'reembolsos')::int = 1 and (n ->> 'testando')::int = 1, 'funil do link: ' || n::text) from (select public.gestao_parceiros() -> 0 -> 'numeros' n) z;
select t.confere(public.gestao_pedidos()::text not like '%"email"%', 'os pedidos vêm sem o campo e-mail');
select t.falha($$select public.gestao_nota_salvar(null, '{"tipo":"arquivo","titulo":"x y","link":"javascript:alert(1)"}')$$, 'check', 'link só https');
select public.gestao_nota_salvar(null, '{"tipo":"meta","titulo":"Cem","medida":"assinantes","alvo":100,"resultado":"indo"}');
select t.confere(json_array_length(l) = 1 and (l -> 0 ->> 'alvo')::int = 100 and l -> 0 ->> 'resultado' = 'indo' and l -> 0 ->> 'etapa' = 'planejado', 'guarda meta e como se saiu') from (select public.gestao_notas_lista() l) z;
select t.como('influ@x.com');
select t.confere(public.parceiro_painel() ->> 'codigo' = 'INFLU1' and json_array_length(public.parceiro_painel() -> 'comentarios') = 0, 'parceiro vê o seu; comentário só depois de liberado');
select t.falha('select public.gestao_resumo()', 'sem_permissao', 'parceiro não vê a gestão');
select t.como('dona@x.com');
select public.gestao_responder((x ->> 'id')::uuid, 'feita', 'Pronto', true) from json_array_elements(public.gestao_pedidos()) x where x ->> 'texto' like '%c1@%' or x ->> 'texto' like '%outro@%';
select t.como('influ@x.com');
select t.confere(json_array_length(public.parceiro_painel() -> 'comentarios') = 1, 'só o liberado e só de quem veio pelo link dele');
select t.como('dona@x.com'); select public.gestao_parceiro_salvar('INFLU1', 'Influ', 'influ@x.com', 'influenciador', false);
select t.como('influ@x.com'); select t.falha('select public.parceiro_painel()', 'sem_permissao', 'parceiro desligado perde o painel');
\echo GESTAO CERTO
