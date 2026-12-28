-- =====================================================================
-- Meus Gastos — Meu grupo: aviso no celular quando um amigo posta, e duas pessoas com o mesmo apelido separadas
-- Rode este arquivo UMA vez no Supabase: SQL Editor → New query → cole tudo → Run. Pode rodar de novo sem problema.
-- Depende de salas.sql, momentos.sql e avisos.sql (que já estão no ar). Não apaga nem muda nada do que as pessoas já têm.
-- Se um dia rodar salas.sql ou momentos.sql de novo, rode este outra vez depois deles.
-- A ordem com a função "avisos" não importa: a versão antiga dela recusa este pedido, e ninguém recebe nada até ela ser publicada.
--
-- Como funciona:
--   1. Só avisa quem ligou o aviso no app. Ninguém recebe sem pedir.
--   2. Avisa de treino feito, treino marcado, receita e foto. Conversa, água e comida não avisam.
--   3. No máximo um aviso por hora de cada grupo (treino marcado: um a cada 5 minutos). De noite, nenhum.
--   4. Quem bloqueou, ou foi bloqueado, não recebe aviso da outra pessoa.
--   5. Se o aviso falhar, a mensagem ou a foto entra no grupo do mesmo jeito.
-- =====================================================================

create table if not exists public.sala_avisos (
  sala_id uuid not null references public.salas (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  quando  timestamptz not null default now(),
  primary key (sala_id, user_id)
);
create index if not exists sala_avisos_user on public.sala_avisos (user_id);
alter table public.sala_avisos enable row level security;
revoke all on public.sala_avisos from public, anon, authenticated;

-- Quem quer aviso deste grupo: ligou no app, tem aparelho inscrito, não é quem postou e não há bloqueio entre os dois.
create or replace function public.grupo_quer_aviso(s uuid, autor uuid) returns table (user_id uuid)
language sql stable security definer set search_path = '' as $$
  select m.user_id from public.sala_membros m join public.preferencias p on p.user_id = m.user_id
  where m.sala_id = s and m.user_id <> autor and p.dados -> 'avisos' ->> 'grupo' = 'true'
    and exists (select 1 from public.avisos_push a where a.user_id = m.user_id)
    and not exists (select 1 from public.bloqueios k where (k.user_id = m.user_id and k.bloqueado = autor) or (k.user_id = autor and k.bloqueado = m.user_id));
$$;

-- O que esta mensagem é para o aviso. Vazio = não avisa.
create or replace function public.grupo_tipo_aviso(t text) returns text
language sql immutable set search_path = '' as $$
  select case when t ~ '^[^ ]+ Treinei(:| ·)' then 'treino' when t ~ '^[^ ]+ Treino juntos: ' then 'junto' when t ~ '^[^ ]+ Receita: ' then 'receita' else '' end;
$$;

-- A função "avisos" chama aqui para saber quem avisar. Cada chamada já marca a hora, então ninguém recebe repetido.
create or replace function public.grupo_para_avisar(origem text, i bigint) returns table (user_id uuid, tipo text, apelido text, sala text, texto text)
language plpgsql security definer set search_path = '' as $$
declare x record;
begin
  if origem = 'foto' then
    select f.sala_id, f.user_id as autor, 'foto'::text as tipo, f.legenda as texto into x from public.momentos f where f.id = i and not f.apagado and f.criado > now() - interval '10 minutes';
  else
    select g.sala_id, g.user_id as autor, public.grupo_tipo_aviso(g.texto) as tipo, g.texto into x from public.sala_mensagens g where g.id = i and g.tipo = 'texto' and g.criado > now() - interval '10 minutes';
  end if;
  if x.sala_id is null or x.tipo = '' then return; end if;
  return query
    with vez as (
      insert into public.sala_avisos as a (sala_id, user_id) select x.sala_id, q.user_id from public.grupo_quer_aviso(x.sala_id, x.autor) q
      on conflict on constraint sala_avisos_pkey do update set quando = now()
        where a.quando < now() - case when x.tipo = 'junto' then interval '5 minutes' else interval '1 hour' end
      returning a.user_id)
    select v.user_id, x.tipo, b.apelido, s.nome, x.texto from vez v
      join public.salas s on s.id = x.sala_id and s.tipo = 'privada'
      join public.sala_membros b on b.sala_id = x.sala_id and b.user_id = x.autor;
end $$;

-- Mensagem ou foto nova: chama a função "avisos". Usa um cabeçalho próprio, que a versão antiga da função recusa.
create or replace function public.grupo_avisa() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  begin
    if exists (select 1 from public.salas s where s.id = new.sala_id and s.tipo = 'privada' and s.nome like '💪%')
       and exists (select 1 from public.grupo_quer_aviso(new.sala_id, new.user_id)) then
      perform net.http_post(
        url := 'https://ebaivarzdqekmhnyrwxo.supabase.co/functions/v1/avisos',
        headers := jsonb_build_object('Content-Type', 'application/json',
          'x-grupo-segredo', (select d.decrypted_secret from vault.decrypted_secrets d where d.name = 'avisos_segredo')),
        body := jsonb_build_object('origem', tg_argv[0], 'id', new.id),
        timeout_milliseconds := 20000);
    end if;
  exception when others then null; end;
  return new;
end $$;
drop trigger if exists grupo_avisa_msg on public.sala_mensagens;
create trigger grupo_avisa_msg after insert on public.sala_mensagens for each row when (new.tipo = 'texto' and public.grupo_tipo_aviso(new.texto) <> '') execute function public.grupo_avisa('msg');
drop trigger if exists grupo_avisa_foto on public.momentos;
create trigger grupo_avisa_foto after insert on public.momentos for each row execute function public.grupo_avisa('foto');

-- A conversa passa a dizer "quem": um código que só vale neste grupo, para separar duas pessoas com o mesmo apelido.
-- Não é o número da conta, e não dá para chegar nele por aqui. O resto é igual ao de supabase/momentos.sql.
create or replace function public.sala_msgs(s uuid, depois bigint default 0) returns json
language plpgsql stable security definer set search_path = '' as $$
declare eu uuid := (select auth.uid()); dono boolean;
begin
  if eu is null then raise exception 'sem_login'; end if;
  if public.sala_apelido(s) is null then raise exception 'fora_da_sala'; end if;
  dono := exists (select 1 from public.salas x where x.id = s and x.dono = eu);
  return coalesce((select json_agg(x order by x.id) from (
    select g.id, g.apelido, g.tipo, g.texto, g.duracao, g.criado, (g.user_id = eu) as eu, (g.user_id = eu or dono) as pode_apagar,
      left(md5(s::text || ':' || g.user_id::text), 10) as quem
    from public.sala_mensagens g where g.sala_id = s and g.id > coalesce(depois, 0)
      and not exists (select 1 from public.bloqueios k where k.user_id = eu and k.bloqueado = g.user_id)
    order by g.id desc limit 50) x), '[]'::json);
end $$;

revoke all on function public.grupo_quer_aviso(uuid, uuid), public.grupo_tipo_aviso(text), public.grupo_para_avisar(text, bigint), public.grupo_avisa(), public.sala_msgs(uuid, bigint) from public, anon, authenticated;
grant execute on function public.grupo_para_avisar(text, bigint) to service_role;
grant execute on function public.sala_msgs(uuid, bigint) to authenticated;
grant select on public.sala_avisos to service_role;
