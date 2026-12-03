-- Ofertas lidas pelo app Android (testadores que ligaram "Ajudar a melhorar a leitura"), para estudar e acertar a leitura.
-- Já aplicado no projeto em 03/12/2026.
create table if not exists public.leituras_oferta (
  id bigserial primary key,
  criado timestamptz not null default now(),
  aparelho text,
  versao text,
  app text,
  origem text,           -- texto | imagem
  entendeu boolean,
  valor numeric, km numeric, min numeric,
  texto text not null check (length(texto) <= 8000)
);
alter table public.leituras_oferta enable row level security;
drop policy if exists "app grava leitura" on public.leituras_oferta;
create policy "app grava leitura" on public.leituras_oferta for insert to anon, authenticated with check (length(texto) <= 8000);
grant insert on public.leituras_oferta to anon, authenticated;
grant usage, select on sequence public.leituras_oferta_id_seq to anon, authenticated;
