-- ============================================================
-- De Olho Colatina — editar demanda, exclusão só no começo
-- e denúncias para a moderação (14/12/2026)
-- ============================================================
-- COMO USAR (Andre):
--   Supabase > seu projeto > SQL Editor > New query.
--   Cole este arquivo INTEIRO e clique em Run.
--   É idempotente: pode rodar de novo sem quebrar.
--
-- O que muda:
--   1. occurrences.edited_at — selo "editada em DD/MM" no card.
--      Um gatilho marca a data quando título/categoria/descrição/
--      bairro/endereço/local mudam (foto o site marca também).
--   2. occurrence_photos.sort_order — ordem da galeria; a
--      primeira foto (sort_order 0) é a capa. Autor/moderador
--      podem atualizar a ordem.
--   3. Exclusão pelo autor só no começo: menos de 24h E zero
--      apoios. Depois disso a demanda é patrimônio da comunidade
--      e só sai pela moderação (ocultar/remover com motivo).
--      Master/moderador continuam removendo qualquer uma.
--   4. Tabela reports (denúncias): morador logado denuncia com
--      motivo; só master/moderador lê e resolve/ignora.
-- ============================================================

-- ---------- 1. Selo de edição ----------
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

-- ---------- 2. Ordem das fotos (capa = primeira) ----------
alter table public.occurrence_photos
  add column if not exists sort_order integer not null default 0;

-- Preenche a ordem das fotos que já existem (ordem de envio).
update public.occurrence_photos p
set sort_order = ranked.rn - 1
from (
  select id, row_number() over (
           partition by occurrence_id
           order by created_at asc, storage_path asc) as rn
  from public.occurrence_photos
) ranked
where p.id = ranked.id;

-- Autor (e moderação) pode reordenar as fotos da demanda.
drop policy if exists "autor reordena foto" on public.occurrence_photos;
create policy "autor reordena foto" on public.occurrence_photos for update
  using (exists (select 1 from public.occurrences o
                 where o.id = occurrence_id
                   and (o.author_id = auth.uid() or public.is_moderator())))
  with check (exists (select 1 from public.occurrences o
                      where o.id = occurrence_id
                        and (o.author_id = auth.uid() or public.is_moderator())));

-- Moderador também pode apagar a linha da foto (o arquivo já podia).
drop policy if exists "autor apaga foto" on public.occurrence_photos;
create policy "autor apaga foto" on public.occurrence_photos for delete
  using (exists (select 1 from public.occurrences o
                 where o.id = occurrence_id
                   and (o.author_id = auth.uid() or public.is_moderator())));

-- ---------- 3. Exclusão pelo autor só no começo ----------
-- Menos de 24h E zero apoios. Fora disso, só a moderação remove.
drop policy if exists "autor apaga a sua" on public.occurrences;
create policy "autor apaga a sua" on public.occurrences for delete
  using (
    public.is_moderator()
    or (
      author_id = auth.uid()
      and created_at > now() - interval '24 hours'
      and not exists (select 1 from public.supports s
                      where s.occurrence_id = occurrences.id)
    )
  );

-- ---------- 4. Denúncias (reports) ----------
create table if not exists public.reports (
  id uuid primary key default gen_random_uuid(),
  occurrence_id uuid not null references public.occurrences (id) on delete cascade,
  reporter_id uuid not null references public.profiles (id) on delete cascade,
  reason text not null check (char_length(reason) between 3 and 120),
  details text check (char_length(details) <= 500),
  status text not null default 'pendente'
    check (status in ('pendente','resolvida','ignorada')),
  resolved_at timestamptz,
  resolved_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now()
);

-- Uma denúncia pendente por morador por demanda (sem enxurrada).
create unique index if not exists reports_one_pending_per_reporter
  on public.reports (occurrence_id, reporter_id)
  where status = 'pendente';

create index if not exists reports_status_created_idx
  on public.reports (status, created_at desc);

alter table public.reports enable row level security;

-- Morador logado denuncia em nome próprio.
drop policy if exists "logado denuncia" on public.reports;
create policy "logado denuncia" on public.reports for insert
  with check (auth.uid() = reporter_id);

-- Só a moderação lê a fila (quem denunciou não fica exposto).
drop policy if exists "moderacao le denuncias" on public.reports;
create policy "moderacao le denuncias" on public.reports for select
  using (public.is_moderator());

-- Só a moderação resolve/ignora. Sem policy de delete:
-- denúncia tratada fica registrada, não some.
drop policy if exists "moderacao resolve denuncia" on public.reports;
create policy "moderacao resolve denuncia" on public.reports for update
  using (public.is_moderator())
  with check (public.is_moderator());

-- ---------- 5. GRANTs ----------
grant select, insert, update on public.reports to authenticated;
grant update on public.occurrence_photos to authenticated;

-- Conferência (opcional):
-- select column_name from information_schema.columns
-- where table_schema='public' and table_name='occurrences'
--   and column_name='edited_at';
-- select count(*) as denuncias_pendentes from public.reports
-- where status='pendente';
