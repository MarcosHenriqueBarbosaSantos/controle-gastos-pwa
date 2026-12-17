-- =====================================================================
-- Meus Gastos — jornada compartilhada entre celular e tablet (v369)
-- Rode este arquivo UMA vez no Supabase: SQL Editor → New query → cole tudo → Run.
-- Pode rodar de novo sem problema (não apaga nada que já exista).
--
-- Como funciona:
--   1. A jornada que está rodando passa a viver na conta, e não só no aparelho. Cada coisa que a pessoa faz
--      (começar, pausar, continuar, anotar ganho ou km, encerrar, descartar, reabrir) vira uma linha pequena
--      em public.jornada_eventos, com o HORÁRIO EXATO em que aconteceu.
--   2. O app calcula o estado (cronômetro, pausas, ganho anotado) somando essas linhas. Por isso dois aparelhos
--      com relógios um pouco diferentes mostram o mesmo cronômetro, e duas ações quase juntas não se perdem.
--   3. Cada linha tem um código próprio criado no aparelho: mandar a mesma linha duas vezes não duplica nada.
--   4. Só pode existir UM encerramento (ou descarte) por jornada: se os dois aparelhos encerram ao mesmo tempo,
--      o banco aceita o primeiro e avisa o segundo ("ja_encerrada"), e o ganho não é lançado duas vezes.
--   5. Cada pessoa só enxerga e só grava as próprias linhas (RLS). A tabela não aceita gravação direta:
--      o app grava pelas funções jornada_enviar e jornada_ler, que sempre usam o login de quem chamou.
--   6. Nada de dado pessoal novo: são os mesmos horários que já ficam nas jornadas da conta (início, pausas,
--      fim, ganho e km anotados) e um nome do aparelho ("celular" ou "tablet"). Linhas de jornadas encerradas
--      há mais de 7 dias são apagadas sozinhas.
--   7. Sem este arquivo o app continua funcionando como antes, só que a jornada fica em cada aparelho.
-- =====================================================================

create table if not exists public.jornada_eventos (
  id       uuid primary key,                                                        -- criado no aparelho: reenviar não duplica
  user_id  uuid not null default auth.uid() references auth.users (id) on delete cascade,
  jornada  uuid not null,                                                           -- a jornada a que o evento pertence
  tipo     text not null check (tipo in ('iniciar', 'pausar', 'retomar', 'campos', 'encerrar', 'descartar', 'reabrir')),
  em       bigint not null,                                                         -- horário exato (ms desde 1970), na hora do servidor
  ciclo    integer not null default 0 check (ciclo between 0 and 50),               -- sobe 1 a cada vez que a jornada é reaberta
  dados    jsonb not null default '{}'::jsonb,
  criado   timestamptz not null default now()
);

create index if not exists jornada_eventos_user_criado on public.jornada_eventos (user_id, criado desc);
create index if not exists jornada_eventos_user_jornada on public.jornada_eventos (user_id, jornada, em);
-- Um fim só por jornada (e por reabertura): é isto que impede encerrar duas vezes.
create unique index if not exists jornada_eventos_um_fim on public.jornada_eventos (user_id, jornada, ciclo) where tipo in ('encerrar', 'descartar');

alter table public.jornada_eventos enable row level security;
drop policy if exists jornada_eventos_le_so_os_meus on public.jornada_eventos;
create policy jornada_eventos_le_so_os_meus on public.jornada_eventos for select to authenticated using (user_id = (select auth.uid()));
revoke all on public.jornada_eventos from public, anon, authenticated;
grant select on public.jornada_eventos to authenticated;

-- Grava um evento. Devolve { status, agora }:
--   novo          gravou
--   repetido      esse mesmo evento já estava lá (reenvio): tudo certo
--   ja_encerrada  a jornada já foi encerrada ou descartada por outro aparelho: este evento não vale
--   invalido      formato, horário ou tamanho fora do normal: o app descarta
create or replace function public.jornada_enviar(ev json)
returns json language plpgsql security definer set search_path = '' as $$
declare
  eu uuid := (select auth.uid());
  agora bigint := (extract(epoch from clock_timestamp()) * 1000)::bigint;
  v_id uuid; v_j uuid; v_tipo text; v_em bigint; v_ciclo integer; v_dados jsonb;
begin
  if eu is null then raise exception 'sem_login'; end if;
  begin
    v_id := (ev->>'id')::uuid; v_j := (ev->>'jornada')::uuid; v_tipo := ev->>'tipo'; v_em := (ev->>'em')::bigint;
    v_ciclo := coalesce((ev->>'ciclo')::integer, 0); v_dados := coalesce((ev->'dados')::jsonb, '{}'::jsonb);
  exception when others then
    return json_build_object('status', 'invalido', 'agora', agora);
  end;
  if v_tipo is null or v_tipo not in ('iniciar', 'pausar', 'retomar', 'campos', 'encerrar', 'descartar', 'reabrir')
     or v_em < agora - 7 * 86400000::bigint or v_em > agora + 600000
     or v_ciclo not between 0 and 50 or length(v_dados::text) > 12000 then
    return json_build_object('status', 'invalido', 'agora', agora);
  end if;
  if exists (select 1 from public.jornada_eventos e where e.id = v_id and e.user_id = eu) then
    return json_build_object('status', 'repetido', 'agora', agora);
  end if;
  -- Teto por jornada, para um aparelho com defeito não encher a tabela.
  if (select count(*) from public.jornada_eventos e where e.user_id = eu and e.jornada = v_j) >= 600 then
    return json_build_object('status', 'invalido', 'agora', agora);
  end if;
  begin
    insert into public.jornada_eventos (id, user_id, jornada, tipo, em, ciclo, dados) values (v_id, eu, v_j, v_tipo, v_em, v_ciclo, v_dados);
  exception when unique_violation then
    if exists (select 1 from public.jornada_eventos e where e.id = v_id and e.user_id = eu) then
      return json_build_object('status', 'repetido', 'agora', agora);
    end if;
    return json_build_object('status', 'ja_encerrada', 'agora', agora);
  end;
  -- Limpeza: some o que é de jornada encerrada há mais de 7 dias.
  if v_tipo in ('encerrar', 'descartar') then
    delete from public.jornada_eventos d where d.user_id = eu and d.jornada in (
      select f.jornada from public.jornada_eventos f where f.user_id = eu and f.tipo in ('encerrar', 'descartar') and f.criado < now() - interval '7 days');
  end if;
  return json_build_object('status', 'novo', 'agora', agora);
end $$;

-- Lê os eventos das jornadas que importam (as que ainda não terminaram e as dos últimos 3 dias), na ordem em que aconteceram,
-- a hora do servidor (para o aparelho acertar o relógio) e um sinal de que entrou ou saiu lançamento recente
-- (para o outro aparelho atualizar os gastos da jornada).
create or replace function public.jornada_ler()
returns json language plpgsql security definer set search_path = '' as $$
declare eu uuid := (select auth.uid());
begin
  if eu is null then raise exception 'sem_login'; end if;
  return json_build_object(
    'agora', (extract(epoch from clock_timestamp()) * 1000)::bigint,
    'eventos', coalesce((select json_agg(x order by x.em, x.id) from (
      select e.id, e.jornada, e.tipo, e.em, e.ciclo, e.dados
      from public.jornada_eventos e
      where e.user_id = eu and (
        e.criado > now() - interval '3 days'
        or not exists (select 1 from public.jornada_eventos f where f.user_id = eu and f.jornada = e.jornada and f.tipo in ('encerrar', 'descartar')))
      order by e.em desc, e.id limit 500) x), '[]'::json),
    'lanc', (select count(*)::text || ':' || coalesce(max(l.created_at)::text, '') from public.lancamentos l where l.user_id = eu and l.data >= current_date - 3));
end $$;

revoke all on function public.jornada_enviar(json) from public, anon;
revoke all on function public.jornada_ler() from public, anon;
grant execute on function public.jornada_enviar(json) to authenticated;
grant execute on function public.jornada_ler() to authenticated;
