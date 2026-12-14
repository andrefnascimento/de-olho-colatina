-- De Olho Colatina — esquema do banco (Supabase/Postgres)
-- Como usar: crie um projeto gratuito em https://supabase.com, abra
-- SQL Editor, cole este arquivo inteiro e execute. Depois preencha
-- assets/config.js com a URL e a anon key (Settings > API).
-- NUNCA exponha a service_role key no site.

create extension if not exists pgcrypto;

-- Perfil público do morador (nome exibido; e-mail fica no Auth, privado)
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null,
  created_at timestamptz not null default now()
);

-- Demandas de manutenção urbana
create table if not exists public.occurrences (
  id uuid primary key default gen_random_uuid(),
  author_id uuid not null references public.profiles (id) on delete cascade,
  category text not null,
  title text not null check (char_length(title) <= 90),
  description text check (char_length(description) <= 600),
  neighborhood text not null,
  address text,
  latitude double precision,
  longitude double precision,
  reported_to_city_hall boolean not null default false,
  protocol text,
  status text not null default 'open' check (status in ('open','resolved')),
  resolved_at timestamptz,
  resolution_note text,
  last_confirmed_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

-- Fotos de cada demanda (arquivos no Storage, bucket occurrence-photos)
create table if not exists public.occurrence_photos (
  id uuid primary key default gen_random_uuid(),
  occurrence_id uuid not null references public.occurrences (id) on delete cascade,
  storage_path text not null,
  is_after_photo boolean not null default false, -- foto do "depois" (resolvido)
  created_at timestamptz not null default now()
);

-- "Eu também vi" + confirmação "ainda está assim?"
create table if not exists public.supports (
  occurrence_id uuid not null references public.occurrences (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  still_there boolean not null default false,
  created_at timestamptz not null default now(),
  primary key (occurrence_id, user_id)
);

-- Segurança por linha (RLS): leitura pública, escrita só autenticado,
-- e cada autor só edita/apaga o que é dele.
alter table public.profiles enable row level security;
alter table public.occurrences enable row level security;
alter table public.occurrence_photos enable row level security;
alter table public.supports enable row level security;

drop policy if exists "perfis visiveis" on public.profiles;
create policy "perfis visiveis" on public.profiles for select using (true);
drop policy if exists "cria o proprio perfil" on public.profiles;
create policy "cria o proprio perfil" on public.profiles for insert
  with check (auth.uid() = id);
drop policy if exists "edita o proprio perfil" on public.profiles;
create policy "edita o proprio perfil" on public.profiles for update
  using (auth.uid() = id);

drop policy if exists "ocorrencias publicas" on public.occurrences;
create policy "ocorrencias publicas" on public.occurrences for select using (true);
drop policy if exists "logado registra" on public.occurrences;
create policy "logado registra" on public.occurrences for insert
  with check (auth.uid() = author_id);
drop policy if exists "autor edita a sua" on public.occurrences;
create policy "autor edita a sua" on public.occurrences for update
  using (auth.uid() = author_id);
drop policy if exists "autor apaga a sua" on public.occurrences;
create policy "autor apaga a sua" on public.occurrences for delete
  using (auth.uid() = author_id);

drop policy if exists "fotos publicas" on public.occurrence_photos;
create policy "fotos publicas" on public.occurrence_photos for select using (true);
drop policy if exists "autor adiciona foto" on public.occurrence_photos;
create policy "autor adiciona foto" on public.occurrence_photos for insert
  with check (exists (select 1 from public.occurrences o
                      where o.id = occurrence_id and o.author_id = auth.uid()));
drop policy if exists "autor apaga foto" on public.occurrence_photos;
create policy "autor apaga foto" on public.occurrence_photos for delete
  using (exists (select 1 from public.occurrences o
                 where o.id = occurrence_id and o.author_id = auth.uid()));

drop policy if exists "apoios publicos" on public.supports;
create policy "apoios publicos" on public.supports for select using (true);
drop policy if exists "logado apoia" on public.supports;
create policy "logado apoia" on public.supports for insert
  with check (auth.uid() = user_id);
drop policy if exists "atualiza o proprio apoio" on public.supports;
create policy "atualiza o proprio apoio" on public.supports for update
  using (auth.uid() = user_id);
drop policy if exists "remove o proprio apoio" on public.supports;
create policy "remove o proprio apoio" on public.supports for delete
  using (auth.uid() = user_id);

-- Bucket público de fotos (leitura pública; envio só autenticado)
insert into storage.buckets (id, name, public)
values ('occurrence-photos','occurrence-photos', true)
on conflict (id) do nothing;

drop policy if exists "fotos leitura publica" on storage.objects;
create policy "fotos leitura publica" on storage.objects for select
  using (bucket_id = 'occurrence-photos');
drop policy if exists "logado envia foto" on storage.objects;
create policy "logado envia foto" on storage.objects for insert
  with check (bucket_id = 'occurrence-photos' and auth.role() = 'authenticated');
drop policy if exists "dono apaga foto" on storage.objects;
create policy "dono apaga foto" on storage.objects for delete
  using (bucket_id = 'occurrence-photos' and owner = auth.uid());

-- ============================================================
-- Ajustes de 13/12/2026: comunicação honesta com a prefeitura
-- + ideias de melhoria votadas pela comunidade.
-- (Se o banco já existir, rode só este bloco; ele é idempotente
-- onde possível. Em banco novo, o arquivo inteiro roda de uma vez.)
-- ============================================================

-- Situação da demanda junto à prefeitura, separada do status
-- aberto/resolvido: postar no De Olho NÃO é protocolar.
--   deolho      = só no De Olho, ainda não encaminhada
--   lote        = encaminhada no resumo semanal à Ouvidoria
--   protocolada = protocolada oficialmente (com protocol)
--   respondida  = prefeitura respondeu, aguardando solução
alter table public.occurrences
  add column if not exists city_status text not null default 'deolho'
    check (city_status in ('deolho','lote','protocolada','respondida')),
  add column if not exists forwarded_at timestamptz,  -- entrou no lote semanal
  add column if not exists responded_at timestamptz;  -- prefeitura respondeu

-- reported_to_city_hall vira legado: manter sincronizado na aplicação
-- (true quando city_status in ('protocolada','respondida')).

-- Ideias de melhoria para a cidade, propostas e votadas pela comunidade.
-- As mais votadas são encaminhadas à prefeitura, que pode analisar
-- direto na plataforma. Status: votacao -> encaminhada -> analise
-- -> aprovada / inviavel.
create table if not exists public.ideas (
  id uuid primary key default gen_random_uuid(),
  author_id uuid not null references public.profiles (id) on delete cascade,
  title text not null check (char_length(title) <= 90),
  description text not null check (char_length(description) <= 600),
  neighborhood text not null,
  photo_path text, -- arquivo no bucket occurrence-photos (pasta ideas/)
  status text not null default 'votacao'
    check (status in ('votacao','encaminhada','analise','aprovada','inviavel')),
  forwarded_at timestamptz,
  created_at timestamptz not null default now()
);

-- Um voto por morador por ideia.
create table if not exists public.idea_votes (
  idea_id uuid not null references public.ideas (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (idea_id, user_id)
);

alter table public.ideas enable row level security;
alter table public.idea_votes enable row level security;

drop policy if exists "ideias publicas" on public.ideas;
create policy "ideias publicas" on public.ideas for select using (true);
drop policy if exists "logado propoe ideia" on public.ideas;
create policy "logado propoe ideia" on public.ideas for insert
  with check (auth.uid() = author_id);
-- Autor edita a própria ideia; mudança de status pela curadoria/prefeitura
-- entra depois, com papel próprio (não liberar update geral).
drop policy if exists "autor edita a ideia" on public.ideas;
create policy "autor edita a ideia" on public.ideas for update
  using (auth.uid() = author_id);
drop policy if exists "autor apaga a ideia" on public.ideas;
create policy "autor apaga a ideia" on public.ideas for delete
  using (auth.uid() = author_id);

drop policy if exists "votos publicos" on public.idea_votes;
create policy "votos publicos" on public.idea_votes for select using (true);
drop policy if exists "logado vota" on public.idea_votes;
create policy "logado vota" on public.idea_votes for insert
  with check (auth.uid() = user_id);
drop policy if exists "remove o proprio voto" on public.idea_votes;
create policy "remove o proprio voto" on public.idea_votes for delete
  using (auth.uid() = user_id);

-- ============================================================
-- GRANTs (correção de 13/12/2026): RLS/policies sozinhas não
-- bastam; sem GRANT de tabela o PostgREST responde
-- "permission denied for table ...". Leitura pública para anon,
-- escrita para authenticated — quem filtra linha a linha é o RLS.
-- Se o banco já existe, basta rodar este bloco no SQL Editor.
-- ============================================================
grant usage on schema public to anon, authenticated;

grant select on public.profiles, public.occurrences,
  public.occurrence_photos, public.supports,
  public.ideas, public.idea_votes
  to anon, authenticated;

grant insert, update, delete on public.profiles, public.occurrences,
  public.occurrence_photos, public.supports, public.ideas
  to authenticated;

grant insert, delete on public.idea_votes to authenticated;
