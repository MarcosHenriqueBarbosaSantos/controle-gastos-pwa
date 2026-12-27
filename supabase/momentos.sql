-- =====================================================================
-- Meus Gastos — Momentos do grupo: fotos que só o grupo vê e que somem em 24 horas
-- Rode este arquivo UMA vez no Supabase: SQL Editor → New query → cole tudo → Run.
-- Pode rodar de novo sem problema. Depende de supabase/salas.sql (que já está no ar).
-- Não apaga nem muda nada do que as pessoas já têm.
--
-- Como funciona:
--   1. Só em sala privada, e só quem está nela posta e vê. A foto é reduzida no aparelho antes de subir.
--   2. Depois de 24 horas a foto deixa de aparecer, e é apagada do banco na limpeza de hora em hora.
--   3. No máximo 6 fotos por pessoa em 24 horas e 60 por grupo.
--   4. Quem postou apaga a sua; quem criou o grupo apaga qualquer uma. Quem sai do grupo leva as suas junto.
--   5. Denunciar: some na hora para quem denunciou e, com 2 denúncias, para todos. A foto denunciada fica
--      guardada por 7 dias, sem aparecer para o grupo, só para a análise de quem cuida do app.
--   6. Bloquear: um deixa de ver os momentos do outro, e quem bloqueou deixa de ver as mensagens da pessoa.
-- As tabelas não têm política de leitura: o app só chega aqui pelas funções abaixo.
-- =====================================================================

create table if not exists public.momentos (
  id      bigint generated always as identity primary key,
  sala_id uuid not null references public.salas (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  legenda text not null default '' check (char_length(legenda) <= 120),
  foto    text not null check (char_length(foto) between 500 and 300000),
  apagado boolean not null default false,
  criado  timestamptz not null default now()
);
create index if not exists momentos_sala on public.momentos (sala_id, criado);
create index if not exists momentos_user on public.momentos (user_id, criado);
create index if not exists momentos_criado on public.momentos (criado);

create table if not exists public.momento_reacoes (
  momento_id bigint not null references public.momentos (id) on delete cascade,
  user_id    uuid not null references auth.users (id) on delete cascade,
  tipo       text not null check (tipo in ('forca', 'palmas')),
  primary key (momento_id, user_id)
);
create index if not exists momento_reacoes_user on public.momento_reacoes (user_id);

create table if not exists public.momento_denuncias (
  momento_id bigint not null references public.momentos (id) on delete cascade,
  user_id    uuid not null references auth.users (id) on delete cascade,
  motivo     text not null check (motivo in ('improprio', 'ofensa', 'outra_pessoa', 'outro')),
  criado     timestamptz not null default now(),
  primary key (momento_id, user_id)
);
create index if not exists momento_denuncias_user on public.momento_denuncias (user_id);

create table if not exists public.bloqueios (
  id        bigint generated always as identity primary key,
  user_id   uuid not null references auth.users (id) on delete cascade,
  bloqueado uuid not null references auth.users (id) on delete cascade,
  apelido   text not null default '',
  criado    timestamptz not null default now(),
  unique (user_id, bloqueado),
  check (user_id <> bloqueado)
);
create index if not exists bloqueios_bloqueado on public.bloqueios (bloqueado);

alter table public.momentos enable row level security;
alter table public.momento_reacoes enable row level security;
alter table public.momento_denuncias enable row level security;
alter table public.bloqueios enable row level security;
revoke all on public.momentos, public.momento_reacoes, public.momento_denuncias, public.bloqueios from public, anon, authenticated;

-- Limpeza: 24 horas, ou 7 dias se foi denunciado.
create or replace function public.momentos_limpa() returns void
language sql security definer set search_path = '' as $$
  delete from public.momentos m where m.criado < now() - interval '24 hours'
    and (m.criado < now() - interval '7 days' or not exists (select 1 from public.momento_denuncias d where d.momento_id = m.id));
$$;

-- Esta pessoa pode ver este momento? A regra fica em um lugar só, e todas as funções abaixo passam por ela.
create or replace function public.momento_visivel(m bigint, eu uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.momentos x
    join public.sala_membros a on a.sala_id = x.sala_id and a.user_id = eu
    join public.sala_membros b on b.sala_id = x.sala_id and b.user_id = x.user_id
    where x.id = m and not x.apagado and x.criado > now() - interval '24 hours'
      and not exists (select 1 from public.momento_denuncias d where d.momento_id = x.id and d.user_id = eu)
      and (select count(*) from public.momento_denuncias d where d.momento_id = x.id) < 2
      and not exists (select 1 from public.bloqueios k where (k.user_id = eu and k.bloqueado = x.user_id) or (k.user_id = x.user_id and k.bloqueado = eu)));
$$;

-- Postar. "f" é a foto em texto (data URL de JPEG, já reduzida no aparelho).
create or replace function public.momento_postar(s uuid, f text, l text default '') returns json
language plpgsql security definer set search_path = '' as $$
declare eu uuid := (select auth.uid()); leg text := btrim(coalesce(l, '')); novo public.momentos;
begin
  if eu is null then raise exception 'sem_login'; end if;
  if public.sala_apelido(s) is null or not exists (select 1 from public.salas x where x.id = s and x.tipo = 'privada') then raise exception 'fora_da_sala'; end if;
  if char_length(coalesce(f, '')) > 300000 then raise exception 'foto_grande'; end if;
  if f is null or char_length(f) < 500 or f !~ '^data:image/jpeg;base64,/9j/[A-Za-z0-9+/]+={0,2}$' then raise exception 'foto_invalida'; end if;
  if char_length(leg) > 120 then raise exception 'longa'; end if;
  perform pg_advisory_xact_lock(hashtextextended('momentos:' || s::text, 0));
  perform public.momentos_limpa();
  if (select count(*) from public.momentos x where x.user_id = eu and x.criado > now() - interval '24 hours') >= 6 then raise exception 'momentos_demais'; end if;
  if (select count(*) from public.momentos x where x.sala_id = s and x.criado > now() - interval '24 hours') >= 60 then raise exception 'grupo_cheio_de_momentos'; end if;
  insert into public.momentos (sala_id, user_id, legenda, foto) values (s, eu, leg, f) returning * into novo;
  return json_build_object('id', novo.id, 'criado', novo.criado);
end $$;

-- A lista do grupo, sem as fotos (elas vêm uma a uma, por momento_foto). "quem" é um número só desta lista, nunca o da conta.
create or replace function public.momentos_lista(s uuid) returns json
language plpgsql stable security definer set search_path = '' as $$
declare eu uuid := (select auth.uid()); dono boolean;
begin
  if eu is null then raise exception 'sem_login'; end if;
  if public.sala_apelido(s) is null then raise exception 'fora_da_sala'; end if;
  dono := exists (select 1 from public.salas x where x.id = s and x.dono = eu);
  return coalesce((select json_agg(json_build_object('id', z.id, 'quem', z.quem, 'apelido', z.apelido, 'legenda', z.legenda, 'criado', z.criado, 'eu', z.eu,
      'pode_apagar', z.eu or dono, 'forca', z.forca, 'palmas', z.palmas, 'minha', z.minha) order by z.id)
    from (select x.id, dense_rank() over (order by x.user_id) as quem, b.apelido, x.legenda, x.criado, (x.user_id = eu) as eu,
        (select count(*) from public.momento_reacoes r where r.momento_id = x.id and r.tipo = 'forca') as forca,
        (select count(*) from public.momento_reacoes r where r.momento_id = x.id and r.tipo = 'palmas') as palmas,
        (select r.tipo from public.momento_reacoes r where r.momento_id = x.id and r.user_id = eu) as minha
      from public.momentos x join public.sala_membros b on b.sala_id = x.sala_id and b.user_id = x.user_id
      where x.sala_id = s and x.criado > now() - interval '24 hours' and public.momento_visivel(x.id, eu)) z), '[]'::json);
end $$;

create or replace function public.momento_foto(m bigint) returns text
language plpgsql stable security definer set search_path = '' as $$
declare eu uuid := (select auth.uid());
begin
  if eu is null then raise exception 'sem_login'; end if;
  if not public.momento_visivel(m, eu) then raise exception 'momento_sumiu'; end if;
  return (select x.foto from public.momentos x where x.id = m);
end $$;

-- Reagir com 'forca' ou 'palmas'. Vazio tira a reação.
create or replace function public.momento_reagir(m bigint, r text default null) returns void
language plpgsql security definer set search_path = '' as $$
declare eu uuid := (select auth.uid());
begin
  if eu is null then raise exception 'sem_login'; end if;
  if not public.momento_visivel(m, eu) then raise exception 'momento_sumiu'; end if;
  if coalesce(r, '') = '' then delete from public.momento_reacoes x where x.momento_id = m and x.user_id = eu; return; end if;
  if r not in ('forca', 'palmas') then raise exception 'reacao_invalida'; end if;
  insert into public.momento_reacoes (momento_id, user_id, tipo) values (m, eu, r) on conflict (momento_id, user_id) do update set tipo = excluded.tipo;
end $$;

-- Apagar o meu, ou qualquer um se eu criei o grupo. O denunciado some da tela, mas espera a análise.
create or replace function public.momento_apagar(m bigint) returns void
language plpgsql security definer set search_path = '' as $$
declare eu uuid := (select auth.uid());
begin
  if eu is null then raise exception 'sem_login'; end if;
  if not exists (select 1 from public.momentos x where x.id = m and (x.user_id = eu or exists (select 1 from public.salas s where s.id = x.sala_id and s.dono = eu))) then return; end if;
  if exists (select 1 from public.momento_denuncias d where d.momento_id = m) then update public.momentos set apagado = true where id = m;
  else delete from public.momentos where id = m; end if;
end $$;

create or replace function public.momento_denunciar(m bigint, motivo text) returns void
language plpgsql security definer set search_path = '' as $$
declare eu uuid := (select auth.uid());
begin
  if eu is null then raise exception 'sem_login'; end if;
  if not public.momento_visivel(m, eu) then raise exception 'momento_sumiu'; end if;
  if exists (select 1 from public.momentos x where x.id = m and x.user_id = eu) then raise exception 'momento_seu'; end if;
  if coalesce(motivo, '') not in ('improprio', 'ofensa', 'outra_pessoa', 'outro') then raise exception 'motivo_invalido'; end if;
  insert into public.momento_denuncias (momento_id, user_id, motivo) values (m, eu, momento_denunciar.motivo);
  -- Avisa junto das sugestões, que quem cuida do app já lê. Se não der, a denúncia continua valendo.
  begin insert into public.sugestoes (user_id, tipo, texto, tela) values (eu, 'outro', 'Denúncia de foto no grupo. Número ' || m || '. Motivo: ' || momento_denunciar.motivo || '.', 'momentos'); exception when others then null; end;
end $$;

-- Bloquear quem postou este momento.
create or replace function public.momento_bloquear(m bigint) returns void
language plpgsql security definer set search_path = '' as $$
declare eu uuid := (select auth.uid()); alvo uuid; ap text;
begin
  if eu is null then raise exception 'sem_login'; end if;
  select x.user_id, b.apelido into alvo, ap from public.momentos x
    join public.sala_membros a on a.sala_id = x.sala_id and a.user_id = eu
    join public.sala_membros b on b.sala_id = x.sala_id and b.user_id = x.user_id where x.id = m;
  if alvo is null then raise exception 'momento_sumiu'; end if;
  if alvo = eu then raise exception 'momento_seu'; end if;
  insert into public.bloqueios (user_id, bloqueado, apelido) values (eu, alvo, ap) on conflict (user_id, bloqueado) do nothing;
end $$;
create or replace function public.bloqueios_lista() returns json
language sql stable security definer set search_path = '' as $$
  select coalesce(json_agg(json_build_object('id', k.id, 'apelido', k.apelido) order by k.id), '[]'::json) from public.bloqueios k where k.user_id = (select auth.uid());
$$;
create or replace function public.bloqueio_tirar(b bigint) returns void
language sql security definer set search_path = '' as $$ delete from public.bloqueios k where k.id = b and k.user_id = (select auth.uid()); $$;

-- A conversa passa a esconder as mensagens de quem a pessoa bloqueou. O resto é igual ao de supabase/salas.sql.
create or replace function public.sala_msgs(s uuid, depois bigint default 0) returns json
language plpgsql stable security definer set search_path = '' as $$
declare eu uuid := (select auth.uid()); dono boolean;
begin
  if eu is null then raise exception 'sem_login'; end if;
  if public.sala_apelido(s) is null then raise exception 'fora_da_sala'; end if;
  dono := exists (select 1 from public.salas x where x.id = s and x.dono = eu);
  return coalesce((select json_agg(x order by x.id) from (
    select g.id, g.apelido, g.tipo, g.texto, g.duracao, g.criado, (g.user_id = eu) as eu, (g.user_id = eu or dono) as pode_apagar
    from public.sala_mensagens g where g.sala_id = s and g.id > coalesce(depois, 0)
      and not exists (select 1 from public.bloqueios k where k.user_id = eu and k.bloqueado = g.user_id)
    order by g.id desc limit 50) x), '[]'::json);
end $$;

revoke all on function public.momentos_limpa(), public.momento_visivel(bigint, uuid), public.momento_postar(uuid, text, text), public.momentos_lista(uuid), public.momento_foto(bigint), public.momento_reagir(bigint, text),
  public.momento_apagar(bigint), public.momento_denunciar(bigint, text), public.momento_bloquear(bigint), public.bloqueios_lista(), public.bloqueio_tirar(bigint), public.sala_msgs(uuid, bigint) from public, anon, authenticated;
grant execute on function public.momento_postar(uuid, text, text), public.momentos_lista(uuid), public.momento_foto(bigint), public.momento_reagir(bigint, text),
  public.momento_apagar(bigint), public.momento_denunciar(bigint, text), public.momento_bloquear(bigint), public.bloqueios_lista(), public.bloqueio_tirar(bigint), public.sala_msgs(uuid, bigint) to authenticated;

-- Limpeza de hora em hora, no minuto 40.
do $$ begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.schedule('meus-gastos-momentos', '40 * * * *', 'select public.momentos_limpa()');
  end if;
end $$;

-- Para ver as denúncias (no SQL Editor):
--   select m.id, d.motivo, d.criado, m.legenda, m.user_id from public.momento_denuncias d join public.momentos m on m.id = d.momento_id order by d.criado desc;
-- Para tirar uma foto denunciada de vez:
--   delete from public.momentos where id = ...;
