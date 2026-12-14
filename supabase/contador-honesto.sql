-- ============================================================
-- De Olho Colatina — contador honesto, foto do depois e
-- sinalização "já está resolvido" (14/12/2026)
-- ============================================================
-- COMO USAR (Andre):
--   Supabase > seu projeto > SQL Editor > New query.
--   Cole este arquivo INTEIRO e clique em Run.
--   É idempotente: pode rodar de novo sem quebrar.
--
-- O que muda:
--   1. occurrences.existing_for — "já estava assim há quanto
--      tempo, mais ou menos?" (opcional, sem obrigar chute).
--      O contador continua medindo desde o registro.
--   2. Tabela resolved_signals — morador logado sinaliza "já
--      está resolvido" numa demanda aberta de outra pessoa.
--      Não fecha sozinho: autor/moderação confirmam.
--   3. Foto do depois: autor OU moderação podem adicionar
--      foto (occurrence_photos.is_after_photo já existia).
-- ============================================================

-- ---------- 1. "Já estava assim há quanto tempo?" ----------
alter table public.occurrences
  add column if not exists existing_for text
    check (existing_for is null or existing_for in
      ('recent','weeks','months','long'));

-- Selo de edição também quando esse campo muda (se a coluna
-- edited_at ainda não existir, cria antes do gatilho).
alter table public.occurrences
  add column if not exists edited_at timestamptz;

create or replace function public.mark_occurrence_edited()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  if new.title is distinct from old.title
     or new.category is distinct from old.category
     or new.description is distinct from old.description
     or new.existing_for is distinct from old.existing_for
     or new.neighborhood is distinct from old.neighborhood
     or new.address is distinct from old.address
     or new.latitude is distinct from old.latitude
     or new.longitude is distinct from old.longitude then
    new.edited_at = now();
  end if;
  return new;
end;
$$;

drop trigger if exists mark_occurrence_edited on public.occurrences;
create trigger mark_occurrence_edited
  before update on public.occurrences
  for each row execute function public.mark_occurrence_edited();

-- ---------- 2. Sinalização "já está resolvido" ----------
create table if not exists public.resolved_signals (
  occurrence_id uuid not null references public.occurrences (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (occurrence_id, user_id)
);

create index if not exists resolved_signals_occurrence_idx
  on public.resolved_signals (occurrence_id, created_at desc);

alter table public.resolved_signals enable row level security;

-- Leitura pública junto da demanda (oculta só aparece para
-- autor/moderação, igual apoios e fotos).
drop policy if exists "sinalizacoes publicas" on public.resolved_signals;
create policy "sinalizacoes publicas" on public.resolved_signals for select
  using (exists (select 1 from public.occurrences o
                 where o.id = occurrence_id
                   and (not o.is_hidden or o.author_id = auth.uid()
                        or public.is_moderator())));

-- Morador logado sinaliza em nome próprio, só em demanda aberta
-- de outra pessoa (autor fecha pela tela, não sinaliza a própria).
drop policy if exists "logado sinaliza resolvido" on public.resolved_signals;
create policy "logado sinaliza resolvido" on public.resolved_signals for insert
  with check (
    auth.uid() = user_id
    and exists (select 1 from public.occurrences o
                where o.id = occurrence_id
                  and o.status = 'open'
                  and o.author_id <> auth.uid()
                  and not o.is_hidden)
  );

-- Quem sinalizou pode desfazer a própria sinalização.
drop policy if exists "remove a propria sinalizacao" on public.resolved_signals;
create policy "remove a propria sinalizacao" on public.resolved_signals for delete
  using (auth.uid() = user_id);

-- ---------- 3. Foto do depois por autor ou moderação ----------
-- Antes só o autor adicionava foto; agora a moderação também pode
-- registrar o depois quando passar pelo local.
drop policy if exists "autor adiciona foto" on public.occurrence_photos;
create policy "autor adiciona foto" on public.occurrence_photos for insert
  with check (exists (select 1 from public.occurrences o
                      where o.id = occurrence_id
                        and (o.author_id = auth.uid()
                             or public.is_moderator())));

-- ---------- 4. GRANTs ----------
grant select on public.resolved_signals to anon, authenticated;
grant insert, delete on public.resolved_signals to authenticated;
grant insert on public.occurrence_photos to authenticated;

-- Conferência (opcional):
-- select column_name from information_schema.columns
-- where table_schema='public' and table_name='occurrences'
--   and column_name='existing_for';
-- select count(*) as sinalizacoes from public.resolved_signals;
