-- =====================================================================
-- Meus Gastos — Comunidade: salas de conversa dos motoristas (texto e áudio curto)
-- Rode este arquivo UMA vez no Supabase: SQL Editor → New query → cole tudo → Run.
-- Se rodar este de novo, rode depois supabase/momentos.sql, que muda a função sala_msgs para respeitar bloqueios.
-- Pode rodar de novo sem problema. Não depende dos arquivos de desafios.
--
-- Como funciona:
--   1. Salas da cidade (Uber SP, 99 SP, Moto SP...) e salas de ponto de demanda (Tietê, Congonhas...)
--      são abertas a quem tem conta no app. Para ler e escrever, a pessoa entra na sala com um apelido.
--   2. Sala privada: quem cria recebe um código de 6 letras e passa para os amigos. Só entra quem tem o código.
--   3. Cada mensagem guarda o apelido (nunca e-mail ou nome verdadeiro). Texto até 280 letras; áudio até 20 segundos.
--   4. Contra abuso: texto, no máximo 1 a cada 2 segundos e 25 por minuto; áudio, 1 a cada 5 segundos e 8 por minuto.
--   5. Cada pessoa apaga as suas mensagens; quem criou a sala privada apaga qualquer uma.
--   6. Áudios com mais de 3 dias são apagados sozinhos (a cada novo áudio enviado), para o banco não crescer.
-- As tabelas não têm política de leitura: o app só chega aqui pelas funções abaixo.
-- =====================================================================

create table if not exists public.salas (
  id     uuid primary key default gen_random_uuid(),
  nome   text not null check (char_length(nome) between 1 and 40),
  tipo   text not null check (tipo in ('cidade', 'local', 'privada')),
  codigo text unique,
  dono   uuid references auth.users (id) on delete set null,
  ordem  int not null default 100,
  criado timestamptz not null default now()
);
create unique index if not exists salas_nome_publica on public.salas (nome) where tipo <> 'privada';
alter table public.salas enable row level security;
revoke all on public.salas from public, anon, authenticated;

create table if not exists public.sala_membros (
  sala_id uuid not null references public.salas (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  apelido text not null check (char_length(apelido) between 1 and 24),
  entrou  timestamptz not null default now(),
  primary key (sala_id, user_id)
);
create index if not exists sala_membros_user on public.sala_membros (user_id);
alter table public.sala_membros enable row level security;
revoke all on public.sala_membros from public, anon, authenticated;

create table if not exists public.sala_mensagens (
  id      bigint generated always as identity primary key,
  sala_id uuid not null references public.salas (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  apelido text not null check (char_length(apelido) between 1 and 24),
  tipo    text not null default 'texto' check (tipo in ('texto', 'audio')),
  texto   text not null default '' check (char_length(texto) <= 280),
  audio   text check (audio is null or char_length(audio) <= 420000),
  duracao int check (duracao is null or duracao between 1 and 20),
  criado  timestamptz not null default now(),
  check ((tipo = 'texto' and char_length(texto) >= 1) or (tipo = 'audio' and audio is not null and duracao is not null))
);
create index if not exists sala_mensagens_sala on public.sala_mensagens (sala_id, id desc);
create index if not exists sala_mensagens_user on public.sala_mensagens (user_id, criado desc);
create index if not exists sala_mensagens_audio on public.sala_mensagens (criado) where tipo = 'audio';
alter table public.sala_mensagens enable row level security;
revoke all on public.sala_mensagens from public, anon, authenticated;

-- As salas que já nascem prontas.
insert into public.salas (nome, tipo, ordem) values
  ('Papo geral', 'cidade', 1), ('Uber SP', 'cidade', 2), ('99 SP', 'cidade', 3), ('inDrive SP', 'cidade', 4), ('Moto SP', 'cidade', 5), ('Bike elétrica SP', 'cidade', 6),
  ('Terminal Tietê', 'local', 10), ('Terminal Barra Funda', 'local', 11), ('Terminal Pinheiros', 'local', 12), ('Congonhas', 'local', 13), ('Guarulhos', 'local', 14), ('Cajamar (polo 24h)', 'local', 15)
on conflict (nome) where tipo <> 'privada' do nothing;

-- Quem está na sala? Devolve o apelido, ou nulo se a pessoa não entrou.
create or replace function public.sala_apelido(s uuid) returns text
language sql stable security definer set search_path = '' as $$
  select m.apelido from public.sala_membros m where m.sala_id = s and m.user_id = (select auth.uid());
$$;

-- Lista: todas as salas abertas e as privadas de quem pergunta, com quantas pessoas, última mensagem e se a pessoa já entrou.
create or replace function public.salas_lista() returns json
language plpgsql stable security definer set search_path = '' as $$
declare eu uuid := (select auth.uid());
begin
  if eu is null then raise exception 'sem_login'; end if;
  return coalesce((select json_agg(x order by x.ordem, x.nome) from (
    select s.id, s.nome, s.tipo, s.ordem,
           case when s.tipo = 'privada' then s.codigo end as codigo,
           (s.dono = eu) as dono,
           (select count(*) from public.sala_membros m where m.sala_id = s.id) as pessoas,
           exists (select 1 from public.sala_membros m where m.sala_id = s.id and m.user_id = eu) as entrei,
           (select max(g.criado) from public.sala_mensagens g where g.sala_id = s.id) as ultima
    from public.salas s
    where s.tipo <> 'privada' or exists (select 1 from public.sala_membros m where m.sala_id = s.id and m.user_id = eu)
  ) x), '[]'::json);
end $$;

-- Entrar numa sala aberta com um apelido (de novo = só troca o apelido).
create or replace function public.sala_entrar(s uuid, a text) returns json
language plpgsql security definer set search_path = '' as $$
declare eu uuid := (select auth.uid()); ap text := left(btrim(coalesce(a, '')), 24); sl public.salas;
begin
  if eu is null then raise exception 'sem_login'; end if;
  if char_length(ap) = 0 then raise exception 'sem_apelido'; end if;
  select * into sl from public.salas where id = s and tipo <> 'privada';
  if sl.id is null then raise exception 'sala_nao_existe'; end if;
  insert into public.sala_membros (sala_id, user_id, apelido) values (s, eu, ap)
    on conflict (sala_id, user_id) do update set apelido = excluded.apelido;
  return json_build_object('id', sl.id, 'nome', sl.nome, 'tipo', sl.tipo);
end $$;

-- Criar uma sala privada: quem cria já entra e recebe o código para passar aos amigos. No máximo 5 por pessoa.
create or replace function public.sala_criar(n text, a text) returns json
language plpgsql security definer set search_path = '' as $$
declare eu uuid := (select auth.uid()); nm text := left(btrim(coalesce(n, '')), 40); ap text := left(btrim(coalesce(a, '')), 24); cod text; sl public.salas; tentativas int := 0;
begin
  if eu is null then raise exception 'sem_login'; end if;
  if char_length(nm) = 0 then raise exception 'sem_nome'; end if;
  if char_length(ap) = 0 then raise exception 'sem_apelido'; end if;
  if (select count(*) from public.salas x where x.dono = eu and x.tipo = 'privada') >= 5 then raise exception 'salas_demais'; end if;
  loop
    cod := upper(substr(translate(md5(gen_random_uuid()::text), '01', 'GH'), 1, 6));
    exit when not exists (select 1 from public.salas where codigo = cod);
    tentativas := tentativas + 1; if tentativas > 8 then raise exception 'tente_de_novo'; end if;
  end loop;
  insert into public.salas (nome, tipo, codigo, dono) values (nm, 'privada', cod, eu) returning * into sl;
  insert into public.sala_membros (sala_id, user_id, apelido) values (sl.id, eu, ap);
  return json_build_object('id', sl.id, 'nome', sl.nome, 'tipo', sl.tipo, 'codigo', sl.codigo);
end $$;

-- Entrar numa sala privada pelo código que o amigo passou.
create or replace function public.sala_entrar_codigo(cod text, a text) returns json
language plpgsql security definer set search_path = '' as $$
declare eu uuid := (select auth.uid()); ap text := left(btrim(coalesce(a, '')), 24); sl public.salas;
begin
  if eu is null then raise exception 'sem_login'; end if;
  if char_length(ap) = 0 then raise exception 'sem_apelido'; end if;
  select * into sl from public.salas where codigo = upper(btrim(coalesce(cod, ''))) and tipo = 'privada';
  if sl.id is null then raise exception 'codigo_invalido'; end if;
  if (select count(*) from public.sala_membros m where m.sala_id = sl.id) >= 30 and not exists (select 1 from public.sala_membros m where m.sala_id = sl.id and m.user_id = eu) then raise exception 'sala_cheia'; end if;
  insert into public.sala_membros (sala_id, user_id, apelido) values (sl.id, eu, ap)
    on conflict (sala_id, user_id) do update set apelido = excluded.apelido;
  return json_build_object('id', sl.id, 'nome', sl.nome, 'tipo', sl.tipo, 'codigo', sl.codigo);
end $$;

-- Sair da sala. Sala privada sem ninguém some junto com as mensagens.
create or replace function public.sala_sair(s uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare eu uuid := (select auth.uid());
begin
  if eu is null then raise exception 'sem_login'; end if;
  delete from public.sala_membros where sala_id = s and user_id = eu;
  delete from public.salas x where x.id = s and x.tipo = 'privada' and not exists (select 1 from public.sala_membros m where m.sala_id = s);
end $$;

-- Mensagens depois de "depois" (0 = as últimas 50), da mais antiga para a mais nova. O áudio em si vem por sala_audio.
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
    order by g.id desc limit 50) x), '[]'::json);
end $$;

-- Mandar texto.
create or replace function public.sala_msg_enviar(s uuid, t text) returns json
language plpgsql security definer set search_path = '' as $$
declare eu uuid := (select auth.uid()); ap text := public.sala_apelido(s); txt text := btrim(coalesce(t, '')); novo public.sala_mensagens;
begin
  if eu is null then raise exception 'sem_login'; end if;
  if ap is null then raise exception 'fora_da_sala'; end if;
  if char_length(txt) = 0 then raise exception 'vazia'; end if;
  if char_length(txt) > 280 then raise exception 'longa'; end if;
  if exists (select 1 from public.sala_mensagens g where g.user_id = eu and g.tipo = 'texto' and g.criado > now() - interval '2 seconds') then raise exception 'devagar'; end if;
  if (select count(*) from public.sala_mensagens g where g.user_id = eu and g.tipo = 'texto' and g.criado > now() - interval '1 minute') >= 25 then raise exception 'devagar'; end if;
  insert into public.sala_mensagens (sala_id, user_id, apelido, texto) values (s, eu, ap, txt) returning * into novo;
  return json_build_object('id', novo.id, 'apelido', novo.apelido, 'tipo', 'texto', 'texto', novo.texto, 'criado', novo.criado, 'eu', true, 'pode_apagar', true);
end $$;

-- Mandar áudio curto: "a" é o áudio em texto (data URL), até 20 segundos.
create or replace function public.sala_audio_enviar(s uuid, a text, dur int) returns json
language plpgsql security definer set search_path = '' as $$
declare eu uuid := (select auth.uid()); ap text := public.sala_apelido(s); novo public.sala_mensagens;
begin
  if eu is null then raise exception 'sem_login'; end if;
  if ap is null then raise exception 'fora_da_sala'; end if;
  if a is null or char_length(a) < 100 or a not like 'data:audio/%' then raise exception 'audio_invalido'; end if;
  if char_length(a) > 420000 then raise exception 'audio_grande'; end if;
  if coalesce(dur, 0) < 1 or dur > 20 then raise exception 'audio_duracao'; end if;
  if exists (select 1 from public.sala_mensagens g where g.user_id = eu and g.tipo = 'audio' and g.criado > now() - interval '5 seconds') then raise exception 'devagar'; end if;
  if (select count(*) from public.sala_mensagens g where g.user_id = eu and g.tipo = 'audio' and g.criado > now() - interval '1 minute') >= 8 then raise exception 'devagar'; end if;
  delete from public.sala_mensagens g where g.tipo = 'audio' and g.criado < now() - interval '3 days';
  insert into public.sala_mensagens (sala_id, user_id, apelido, tipo, audio, duracao) values (s, eu, ap, 'audio', a, dur) returning * into novo;
  return json_build_object('id', novo.id, 'apelido', novo.apelido, 'tipo', 'audio', 'texto', '', 'duracao', novo.duracao, 'criado', novo.criado, 'eu', true, 'pode_apagar', true);
end $$;

-- Pegar o áudio de uma mensagem (só quem está na sala).
create or replace function public.sala_audio(m bigint) returns text
language plpgsql stable security definer set search_path = '' as $$
declare eu uuid := (select auth.uid()); g public.sala_mensagens;
begin
  if eu is null then raise exception 'sem_login'; end if;
  select * into g from public.sala_mensagens where id = m and tipo = 'audio';
  if g.id is null then raise exception 'audio_sumiu'; end if;
  if public.sala_apelido(g.sala_id) is null then raise exception 'fora_da_sala'; end if;
  return g.audio;
end $$;

-- Apagar: a própria mensagem, ou qualquer uma se a pessoa criou a sala privada.
create or replace function public.sala_msg_apagar(m bigint) returns void
language plpgsql security definer set search_path = '' as $$
declare eu uuid := (select auth.uid());
begin
  if eu is null then raise exception 'sem_login'; end if;
  delete from public.sala_mensagens g where g.id = m and (g.user_id = eu or exists (select 1 from public.salas x where x.id = g.sala_id and x.dono = eu));
end $$;

revoke all on function public.sala_apelido(uuid), public.salas_lista(), public.sala_entrar(uuid, text), public.sala_criar(text, text), public.sala_entrar_codigo(text, text),
  public.sala_sair(uuid), public.sala_msgs(uuid, bigint), public.sala_msg_enviar(uuid, text), public.sala_audio_enviar(uuid, text, int), public.sala_audio(bigint), public.sala_msg_apagar(bigint) from public, anon;
grant execute on function public.salas_lista(), public.sala_entrar(uuid, text), public.sala_criar(text, text), public.sala_entrar_codigo(text, text),
  public.sala_sair(uuid), public.sala_msgs(uuid, bigint), public.sala_msg_enviar(uuid, text), public.sala_audio_enviar(uuid, text, int), public.sala_audio(bigint), public.sala_msg_apagar(bigint) to authenticated;
-- Só as outras funções chamam sala_apelido; o app não precisa dela.
revoke execute on function public.sala_apelido(uuid) from authenticated;
