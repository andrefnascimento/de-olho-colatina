-- De Olho Colatina — LGPD/segurança (20/12/2026)
-- Como usar: Supabase > SQL Editor > cole este arquivo inteiro > Run.
-- Idempotente. Não apaga demandas nem altera o conteúdo delas.
-- Pré-requisitos: moderacao.sql, contador-honesto.sql,
-- editar-denuncias.sql e selo-gps.sql já rodados.
--
-- O que este lote trava NO BANCO (não só na tela):
-- 1. GPS bruto da pessoa (gps_latitude/gps_longitude) deixa de ser
--    legível pela API pública e novos registros não o guardam.
-- 2. Situação oficial, protocolo, datas oficiais e resolução só
--    mudam pela moderação (master/moderador) ou pelo SQL Editor.
-- 3. Demanda nova de morador nasce sempre "deolho", sem protocolo.
-- 4. Upload de foto: só imagem JPEG/PNG/WebP até 2 MB, na pasta do
--    próprio usuário (occurrences/<uid>/... ou ideas/<uid>/...).

-- ---------- 1. Colunas públicas explícitas ----------
-- Revoga a leitura da tabela inteira e concede só as colunas
-- públicas. gps_latitude/gps_longitude ficam fora de propósito.
revoke select on public.occurrences from anon, authenticated;
grant select (
  id, author_id, category, title, description, neighborhood,
  address, latitude, longitude, city_status, protocol,
  forwarded_at, responded_at, status, resolved_at,
  last_confirmed_at, created_at, existing_for, edited_at,
  location_source, gps_accuracy, is_hidden, hidden_reason
) on public.occurrences to anon, authenticated;

-- ---------- 2. Gatilho: campos oficiais só da moderação ----------
create or replace function public.protect_occurrence_official_fields()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  -- SQL Editor (Andre) e moderação: liberado.
  if auth.uid() is null or public.is_moderator() then
    return new;
  end if;

  if tg_op = 'INSERT' then
    -- Morador não nasce protocolado/resolvido nem guarda GPS bruto.
    new.city_status := 'deolho';
    new.reported_to_city_hall := false;
    new.protocol := null;
    new.forwarded_at := null;
    new.responded_at := null;
    new.status := 'open';
    new.resolved_at := null;
    new.resolution_note := null;
    new.gps_latitude := null;
    new.gps_longitude := null;
    new.is_hidden := false;
    new.hidden_reason := null;
    new.hidden_at := null;
    new.hidden_by := null;
    return new;
  end if;

  -- UPDATE de morador: conteúdo/local/foto sim; oficial não.
  if new.author_id is distinct from old.author_id
     or new.city_status is distinct from old.city_status
     or new.reported_to_city_hall is distinct from old.reported_to_city_hall
     or new.protocol is distinct from old.protocol
     or new.forwarded_at is distinct from old.forwarded_at
     or new.responded_at is distinct from old.responded_at
     or new.status is distinct from old.status
     or new.resolved_at is distinct from old.resolved_at
     or new.resolution_note is distinct from old.resolution_note
     or new.created_at is distinct from old.created_at
     or new.is_hidden is distinct from old.is_hidden
     or new.hidden_reason is distinct from old.hidden_reason
     or new.hidden_at is distinct from old.hidden_at
     or new.hidden_by is distinct from old.hidden_by then
    raise exception 'Situação oficial, protocolo e resolução só são atualizados pela moderação.';
  end if;

  -- GPS bruto: morador só pode limpar (null), nunca gravar ponto novo.
  if new.gps_latitude is not null or new.gps_longitude is not null then
    if new.gps_latitude is distinct from old.gps_latitude
       or new.gps_longitude is distinct from old.gps_longitude then
      raise exception 'O GPS bruto da pessoa não é guardado no De Olho.';
    end if;
  end if;

  return new;
end;
$$;

drop trigger if exists protect_occurrence_official_fields
  on public.occurrences;
create trigger protect_occurrence_official_fields
  before insert or update on public.occurrences
  for each row
  execute function public.protect_occurrence_official_fields();

-- ---------- 3. Ideias: status só da curadoria ----------
create or replace function public.protect_idea_status()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  if auth.uid() is null or public.is_moderator() then
    return new;
  end if;
  if tg_op = 'INSERT' then
    new.status := 'votacao';
    new.forwarded_at := null;
    return new;
  end if;
  if new.status is distinct from old.status
     or new.forwarded_at is distinct from old.forwarded_at
     or new.author_id is distinct from old.author_id
     or new.created_at is distinct from old.created_at then
    raise exception 'O status da ideia é definido pela curadoria/moderação.';
  end if;
  return new;
end;
$$;

drop trigger if exists protect_idea_status on public.ideas;
create trigger protect_idea_status
  before insert or update on public.ideas
  for each row execute function public.protect_idea_status();

-- ---------- 4. Bucket de fotos: tipo, tamanho e pasta ----------
update storage.buckets
set file_size_limit = 2097152, -- 2 MB
    allowed_mime_types = array['image/jpeg','image/png','image/webp']
where id = 'occurrence-photos';

drop policy if exists "logado envia foto" on storage.objects;
create policy "logado envia foto" on storage.objects for insert
  with check (
    bucket_id = 'occurrence-photos'
    and auth.role() = 'authenticated'
    and split_part(name, '/', 1) in ('occurrences','ideas')
    and split_part(name, '/', 2) = auth.uid()::text
  );

-- ---------- Conferência rápida (opcional) ----------
-- Deve listar as colunas públicas SEM gps_latitude/gps_longitude:
-- select column_name from information_schema.column_privileges
-- where table_schema='public' and table_name='occurrences'
--   and grantee='anon' and privilege_type='SELECT'
-- order by column_name;
--
-- Limpeza de GPS bruto antigo (decisão do Andre, NÃO roda sozinha):
-- update public.occurrences
-- set gps_latitude = null, gps_longitude = null
-- where gps_latitude is not null or gps_longitude is not null;
