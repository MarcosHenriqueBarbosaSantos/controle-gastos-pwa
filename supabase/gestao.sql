-- =====================================================================
-- Meus Gastos — área de gestão (só quem cuida do app) e painel de quem indica
-- Rode uma vez no Supabase: SQL Editor → New query → cole tudo → Run. Pode rodar de novo: nada é apagado nem duplicado.
-- Precisa de: schema.sql, acesso.sql, sugestoes.sql, erros.sql e uso.sql.
--
-- Depois de rodar, diga quem é a pessoa dona (troque pelo e-mail da SUA conta no app; ele não fica no código):
--   insert into public.gestores (email, papel) values (lower('SEU-EMAIL'), 'dono') on conflict (email) do update set papel = 'dono';
--
-- Quem vê o quê:
--   dono     tudo, e escolhe quem mais gerencia
--   gestor   tudo, menos mudar a equipe
--   parceiro só os números do próprio link e os comentários que a gestão liberou, sem nome nem e-mail de ninguém
-- A regra mora aqui no banco: esconder o botão no app é só conforto. Nenhuma tabela é lida direto pelo app.
-- =====================================================================
create table if not exists public.gestores (
  email  text primary key check (email = lower(email)),
  papel  text not null default 'gestor' check (papel in ('dono', 'gestor')),
  criado timestamptz not null default now()
);
create table if not exists public.parceiros (
  codigo   text primary key check (codigo ~ '^[A-Za-z0-9]{4,24}$'),            -- o final do hotlink da Hotmart
  nome     text not null check (char_length(btrim(nome)) between 2 and 60),
  email    text check (email = lower(email)),                                   -- a conta que vê o painel deste link
  tipo     text not null default 'afiliado' check (tipo in ('afiliado', 'influenciador')),
  ativo    boolean not null default true,
  criado   timestamptz not null default now()
);
create index if not exists parceiros_email on public.parceiros (email);
-- Só contagem por dia: nenhum código de aparelho, IP ou pessoa.
create table if not exists public.parceiro_dias (
  codigo  text not null references public.parceiros (codigo) on delete cascade,
  dia     date not null,
  visitas integer not null default 0,
  toques  integer not null default 0,
  primary key (codigo, dia)
);
-- Plano, ideias, ajustes e arquivos da gestão. Ficam no banco porque o código do app é público.
create table if not exists public.gestao_notas (
  id         uuid primary key default gen_random_uuid(),
  tipo       text not null check (tipo in ('plano', 'ideia', 'ajuste', 'arquivo', 'meta')),
  titulo     text not null check (char_length(btrim(titulo)) between 2 and 120),
  texto      text not null default '' check (char_length(texto) <= 8000),
  link       text check (link ~ '^https://' and char_length(link) <= 500),
  etapa      text not null default 'planejado' check (etapa in ('planejado', 'fazendo', 'feito')),
  resultado  text not null default '' check (char_length(resultado) <= 4000),   -- como se saiu
  medida     text check (medida in ('contas', 'testando', 'assinantes', 'aparelhos')),   -- só nas metas: o número real vem do app
  alvo       integer check (alvo between 1 and 1000000),
  ate        date,
  ordem      integer not null default 0,
  criado     timestamptz not null default now(),
  atualizado timestamptz not null default now()
);
alter table public.gestores enable row level security;
alter table public.parceiros enable row level security;
alter table public.parceiro_dias enable row level security;
alter table public.gestao_notas enable row level security;
revoke all on public.gestores, public.parceiros, public.parceiro_dias, public.gestao_notas from public, anon, authenticated;
alter table public.sugestoes add column if not exists para_parceiro boolean not null default false;
alter table public.acesso_eventos add column if not exists parceiro text;        -- quem indicou, quando a Hotmart informa

-- ---------- quem é quem (uso interno) ----------
create or replace function public.gestao_papel() returns text language sql stable security definer set search_path = '' as $$
  select g.papel from public.gestores g join auth.users u on lower(u.email) = g.email where u.id = auth.uid();
$$;
create or replace function public.gestao_exige(so_dono boolean default false) returns void language plpgsql stable security definer set search_path = '' as $$
declare p text := public.gestao_papel();
begin
  if p is null or (so_dono and p <> 'dono') then raise exception 'sem_permissao' using errcode = 'P0001'; end if;
end $$;
create or replace function public.parceiro_meu() returns text language sql stable security definer set search_path = '' as $$
  select p.codigo from public.parceiros p join auth.users u on lower(u.email) = p.email where u.id = auth.uid() and p.ativo order by p.criado limit 1;
$$;
-- Os e-mails que assinaram por este código: pela conta que chegou no link ou pelo aviso da Hotmart. Reembolso não conta.
create or replace function public.parceiro_numeros(cod text) returns json language sql stable security definer set search_path = '' as $$
  with contas as (
    select lower(u.email) as email from public.preferencias f join auth.users u on u.id = f.user_id where f.dados ->> 'parceiro' = cod
  ), vieram as (
    select email from contas union select e.email from public.acesso_eventos e where e.parceiro = cod and e.evento in ('PURCHASE_APPROVED', 'PURCHASE_COMPLETE')
  ), a as (select x.* from public.acessos x join vieram v on v.email = x.email)
  select json_build_object(
    'visitas', coalesce((select sum(d.visitas) from public.parceiro_dias d where d.codigo = cod), 0),
    'toques', coalesce((select sum(d.toques) from public.parceiro_dias d where d.codigo = cod), 0),
    'contas', (select count(*) from contas),
    'testando', (select count(*) from a where a.origem = 'teste' and a.status = 'ativo' and a.ate >= (now() at time zone 'America/Sao_Paulo')::date),
    'assinaram', (select count(*) from a where a.origem = 'hotmart' and a.status in ('ativo', 'cancelado')),
    'reembolsos', (select count(*) from a where a.origem = 'hotmart' and a.status = 'reembolsado'));
$$;
revoke all on function public.gestao_papel(), public.gestao_exige(boolean), public.parceiro_meu(), public.parceiro_numeros(text) from public, anon, authenticated;

-- ---------- para todos ----------
-- O site e o app somam uma visita ou um toque em "assinar" no link de quem indicou. Código que não existe é ignorado.
create or replace function public.parceiro_conta(cod text, passo text) returns void language plpgsql security definer set search_path = '' as $$
begin
  if passo not in ('visita', 'toque') or not exists (select 1 from public.parceiros p where p.codigo = cod and p.ativo) then return; end if;
  insert into public.parceiro_dias as d (codigo, dia, visitas, toques)
    values (cod, (now() at time zone 'America/Sao_Paulo')::date, (passo = 'visita')::int, (passo = 'toque')::int)
    on conflict (codigo, dia) do update set visitas = least(d.visitas + excluded.visitas, 100000), toques = least(d.toques + excluded.toques, 100000);
end $$;
revoke all on function public.parceiro_conta(text, text) from public;
grant execute on function public.parceiro_conta(text, text) to anon, authenticated;

create or replace function public.painel_meu() returns json language sql stable security definer set search_path = '' as $$
  select json_build_object('papel', public.gestao_papel(), 'parceiro', public.parceiro_meu());
$$;

-- ---------- painel de quem indica ----------
create or replace function public.parceiro_painel() returns json language plpgsql stable security definer set search_path = '' as $$
declare cod text := public.parceiro_meu();
begin
  if cod is null then raise exception 'sem_permissao' using errcode = 'P0001'; end if;
  return json_build_object(
    'codigo', cod, 'nome', (select p.nome from public.parceiros p where p.codigo = cod), 'tipo', (select p.tipo from public.parceiros p where p.codigo = cod),
    'numeros', public.parceiro_numeros(cod),
    'semana', coalesce((select sum(d.visitas) from public.parceiro_dias d where d.codigo = cod and d.dia > (now() at time zone 'America/Sao_Paulo')::date - 7), 0),
    'comentarios', coalesce((select json_agg(json_build_object('tipo', s.tipo, 'texto', s.texto, 'status', s.status, 'resposta', s.resposta, 'dia', s.criado::date) order by s.criado desc)
      from (select x.* from public.sugestoes x join public.preferencias f on f.user_id = x.user_id
            where x.para_parceiro and f.dados ->> 'parceiro' = cod order by x.criado desc limit 30) s), '[]'::json));
end $$;

-- ---------- gestão ----------
create or replace function public.gestao_resumo() returns json language plpgsql stable security definer set search_path = '' as $$
declare hoje date := (now() at time zone 'America/Sao_Paulo')::date;
begin
  perform public.gestao_exige();
  return json_build_object(
    'contas', (select count(*) from auth.users),
    'novas', (select count(*) from auth.users u where u.created_at > now() - interval '7 days'),
    'testando', (select count(*) from public.acessos a where a.origem = 'teste' and a.status = 'ativo' and a.ate >= hoje),
    'acabando', (select count(*) from public.acessos a where a.origem = 'teste' and a.status = 'ativo' and a.ate between hoje and hoje + 1),
    'assinantes', (select count(*) from public.acessos a where a.origem = 'hotmart' and a.status in ('ativo', 'cancelado') and (a.ate is null or a.ate >= hoje)),
    'cancelaram', (select count(*) from public.acessos a where a.origem = 'hotmart' and a.status = 'cancelado'),
    'reembolsos', (select count(*) from public.acessos a where a.origem = 'hotmart' and a.status = 'reembolsado'),
    'aparelhos', (select count(distinct e.dispositivo) from public.eventos_uso e where e.criado > now() - interval '7 days'),
    'pedidos', (select count(*) from public.sugestoes s where s.status = 'nova'),
    'erros', coalesce((select json_agg(x) from (select left(r.mensagem, 160) as mensagem, max(r.versao) as versao, count(*) as vezes from public.erros_app r
      where r.criado > now() - interval '7 days' group by 1 order by 3 desc limit 5) x), '[]'::json));
end $$;

create or replace function public.gestao_pedidos() returns json language plpgsql stable security definer set search_path = '' as $$
begin
  perform public.gestao_exige();
  return coalesce((select json_agg(x) from (select s.id, s.tipo, s.texto, s.tela, s.versao, s.status, s.resposta, s.para_parceiro, s.criado::date as dia, p.nome as parceiro
    from public.sugestoes s left join public.preferencias f on f.user_id = s.user_id left join public.parceiros p on p.codigo = f.dados ->> 'parceiro'
    order by (s.status = 'nova') desc, s.criado desc limit 60) x), '[]'::json);
end $$;
create or replace function public.gestao_responder(i uuid, st text, r text default null, mostra boolean default false) returns void language plpgsql security definer set search_path = '' as $$
begin
  perform public.gestao_exige();
  update public.sugestoes set status = st, resposta = nullif(btrim(coalesce(r, '')), ''), para_parceiro = coalesce(mostra, false), atualizado = now() where id = i;
end $$;

create or replace function public.gestao_parceiros() returns json language plpgsql stable security definer set search_path = '' as $$
begin
  perform public.gestao_exige();
  return coalesce((select json_agg(json_build_object('codigo', p.codigo, 'nome', p.nome, 'email', p.email, 'tipo', p.tipo, 'ativo', p.ativo, 'numeros', public.parceiro_numeros(p.codigo)) order by p.ativo desc, p.criado)
    from public.parceiros p), '[]'::json);
end $$;
create or replace function public.gestao_parceiro_salvar(cod text, n text, e text default null, t text default 'afiliado', ligado boolean default true) returns void language plpgsql security definer set search_path = '' as $$
begin
  perform public.gestao_exige();
  insert into public.parceiros (codigo, nome, email, tipo, ativo) values (btrim(cod), btrim(n), nullif(lower(btrim(coalesce(e, ''))), ''), t, ligado)
    on conflict (codigo) do update set nome = excluded.nome, email = excluded.email, tipo = excluded.tipo, ativo = excluded.ativo;
end $$;

create or replace function public.gestao_notas_lista() returns json language plpgsql stable security definer set search_path = '' as $$
begin
  perform public.gestao_exige();
  return coalesce((select json_agg(json_build_object('id', n.id, 'tipo', n.tipo, 'titulo', n.titulo, 'texto', n.texto, 'link', n.link, 'etapa', n.etapa, 'resultado', n.resultado, 'medida', n.medida, 'alvo', n.alvo, 'ate', n.ate, 'dia', n.criado::date) order by n.ordem, n.criado desc)
    from public.gestao_notas n), '[]'::json);
end $$;
create or replace function public.gestao_nota_salvar(i uuid, n json) returns uuid language plpgsql security definer set search_path = '' as $$
declare r uuid := i;
begin
  perform public.gestao_exige();
  if r is null then insert into public.gestao_notas (tipo, titulo) values (n ->> 'tipo', btrim(n ->> 'titulo')) returning id into r; end if;
  update public.gestao_notas set tipo = n ->> 'tipo', titulo = btrim(n ->> 'titulo'), texto = coalesce(n ->> 'texto', ''), link = nullif(btrim(coalesce(n ->> 'link', '')), ''),
    etapa = coalesce(n ->> 'etapa', 'planejado'), resultado = coalesce(n ->> 'resultado', ''), medida = nullif(n ->> 'medida', ''), alvo = nullif(n ->> 'alvo', '')::integer,
    ate = nullif(n ->> 'ate', '')::date, atualizado = now() where id = r;
  return r;
end $$;
create or replace function public.gestao_nota_apagar(i uuid) returns void language plpgsql security definer set search_path = '' as $$
begin perform public.gestao_exige(); delete from public.gestao_notas where id = i; end $$;

create or replace function public.gestao_equipe() returns json language plpgsql stable security definer set search_path = '' as $$
begin
  perform public.gestao_exige(true);
  return (select json_agg(json_build_object('email', g.email, 'papel', g.papel) order by g.papel, g.criado) from public.gestores g);
end $$;
create or replace function public.gestao_equipe_mudar(e text, entra boolean) returns void language plpgsql security definer set search_path = '' as $$
begin
  perform public.gestao_exige(true);
  if entra then insert into public.gestores (email) values (lower(btrim(e))) on conflict (email) do nothing;
  else delete from public.gestores where email = lower(btrim(e)) and papel <> 'dono'; end if;      -- quem é dono nunca sai por aqui
end $$;

do $$
declare f text;
begin
  foreach f in array array['painel_meu()', 'parceiro_painel()', 'gestao_resumo()', 'gestao_pedidos()', 'gestao_responder(uuid, text, text, boolean)', 'gestao_parceiros()',
    'gestao_parceiro_salvar(text, text, text, text, boolean)', 'gestao_notas_lista()', 'gestao_nota_salvar(uuid, json)', 'gestao_nota_apagar(uuid)', 'gestao_equipe()', 'gestao_equipe_mudar(text, boolean)'] loop
    execute format('revoke all on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
end $$;
