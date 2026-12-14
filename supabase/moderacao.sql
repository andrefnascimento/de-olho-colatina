-- ============================================================
-- De Olho Colatina — moderação e administradores (14/12/2026)
-- ============================================================
-- COMO USAR (Andre):
--   1. Crie sua conta normal no site (e-mail e senha) e confirme
--      o e-mail, se o Supabase pedir.
--   2. Abra o Supabase > seu projeto > SQL Editor > New query.
--   3. Cole este arquivo INTEIRO e clique em Run.
--   4. No PASSO FINAL, no fim do arquivo, troque o e-mail de
--      exemplo pelo SEU e-mail de cadastro e rode só aquele
--      bloco de novo (ou já troque antes de rodar tudo).
--      É isso que te torna o MASTER.
--
-- Papéis:
--   master    = só o Andre. Define quem modera. Não pode ser
--               criado nem removido pelo site, só por aqui (SQL).
--   moderador = oculta/reexibe, remove com motivo, corrige
--               categoria/bairro e avança a situação na prefeitura.
--   morador   = todo mundo que se cadastra. Só mexe nos próprios
--               registros. Não vê o painel.
--
-- Segurança: tudo é garantido por Row Level Security (RLS) no
-- banco, não só escondendo botão no site. Ninguém consegue se
-- promover sozinho: a tabela de papéis só aceita escrita do
-- master, e mesmo o master só cria/remove MODERADOR pelo site.
-- Nenhuma senha é compartilhada: cada pessoa usa o próprio login.
--
-- Este script é idempotente: pode rodar de novo sem quebrar.
-- ============================================================

-- ---------- 1. Tabela de papéis ----------
create table if not exists public.user_roles (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  role text not null check (role in ('master','moderador')),
  granted_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ---------- 2. Ocultar demanda (sem apagar) ----------
alter table public.occurrences
  add column if not exists is_hidden boolean not null default false,
  add column if not exists hidden_reason text,
  add column if not exists hidden_at timestamptz,
  add column if not exists hidden_by uuid references public.profiles (id) on delete set null;

-- ---------- 3. Registro de moderação (transparência) ----------
-- occurrence_id NÃO é chave estrangeira de propósito: o registro
-- precisa sobreviver mesmo quando a demanda é removida de vez.
create table if not exists public.moderation_log (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid references public.profiles (id) on delete set null,
  action text not null check (action in
    ('ocultar','reexibir','remover','editar','avancar_status',
     'promover_moderador','rebaixar_moderador')),
  occurrence_id uuid,
  occurrence_title text,
  target_user_id uuid,
  reason text,
  details jsonb,
  created_at timestamptz not null default now()
);

-- ---------- 4. Funções de papel ----------
-- SECURITY DEFINER para consultar user_roles sem cair nas próprias
-- policies (evita recursão de RLS). search_path fixo por segurança.
create or replace function public.is_master()
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.user_roles
    where user_id = auth.uid() and role = 'master'
  );
$$;

create or replace function public.is_moderator()
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.user_roles
    where user_id = auth.uid() and role in ('master','moderador')
  );
$$;

-- Lista de usuários para o master gerenciar papéis (com e-mail).
-- Só o master consegue: qualquer outro recebe erro. O e-mail não
-- fica em tabela pública; ele é lido de auth.users só aqui dentro.
create or replace function public.list_users_for_master()
returns table (
  id uuid,
  display_name text,
  email text,
  role text,
  created_at timestamptz
)
language plpgsql stable security definer set search_path = ''
as $$
begin
  if not public.is_master() then
    raise exception 'Apenas o master pode listar usuários.';
  end if;
  return query
    select p.id, p.display_name, u.email::text,
           coalesce(r.role, 'morador') as role, p.created_at
    from public.profiles p
    join auth.users u on u.id = p.id
    left join public.user_roles r on r.user_id = p.id
    order by p.created_at asc;
end;
$$;

revoke all on function public.is_master() from public;
revoke all on function public.is_moderator() from public;
revoke all on function public.list_users_for_master() from public;
grant execute on function public.is_master() to anon, authenticated;
grant execute on function public.is_moderator() to anon, authenticated;
grant execute on function public.list_users_for_master() to authenticated;

-- ---------- 5. RLS: tabela de papéis ----------
alter table public.user_roles enable row level security;

-- Cada um vê o próprio papel; o master vê todos.
drop policy if exists "ve o proprio papel" on public.user_roles;
create policy "ve o proprio papel" on public.user_roles for select
  using (user_id = auth.uid() or public.is_master());

-- Só o master promove, e só para MODERADOR (master não se cria pelo site).
drop policy if exists "master promove moderador" on public.user_roles;
create policy "master promove moderador" on public.user_roles for insert
  with check (public.is_master() and role = 'moderador');

drop policy if exists "master ajusta moderador" on public.user_roles;
create policy "master ajusta moderador" on public.user_roles for update
  using (public.is_master() and role = 'moderador')
  with check (public.is_master() and role = 'moderador');

-- Só o master rebaixa, e só moderador (o master não sai pelo site).
drop policy if exists "master rebaixa moderador" on public.user_roles;
create policy "master rebaixa moderador" on public.user_roles for delete
  using (public.is_master() and role = 'moderador');

-- ---------- 6. RLS: demandas com ocultação ----------
-- Leitura: pública só do que NÃO está oculto. Autor vê a própria
-- mesmo oculta; moderador/master vê tudo (para o painel).
drop policy if exists "ocorrencias publicas" on public.occurrences;
create policy "ocorrencias publicas" on public.occurrences for select
  using (not is_hidden or author_id = auth.uid() or public.is_moderator());

-- Edição: autor edita a sua; moderador/master edita qualquer uma
-- (corrigir categoria/bairro, ocultar, avançar status).
-- O gatilho do passo 8 impede o autor de se desocultar sozinho.
drop policy if exists "autor edita a sua" on public.occurrences;
create policy "autor edita a sua" on public.occurrences for update
  using (author_id = auth.uid() or public.is_moderator())
  with check (author_id = auth.uid() or public.is_moderator());

-- Remoção: autor apaga a sua; moderador/master remove qualquer uma.
drop policy if exists "autor apaga a sua" on public.occurrences;
create policy "autor apaga a sua" on public.occurrences for delete
  using (author_id = auth.uid() or public.is_moderator());

-- Fotos e apoios de demanda oculta também somem do público.
drop policy if exists "fotos publicas" on public.occurrence_photos;
create policy "fotos publicas" on public.occurrence_photos for select
  using (exists (
    select 1 from public.occurrences o
    where o.id = occurrence_id
      and (not o.is_hidden or o.author_id = auth.uid() or public.is_moderator())
  ));

drop policy if exists "apoios publicos" on public.supports;
create policy "apoios publicos" on public.supports for select
  using (exists (
    select 1 from public.occurrences o
    where o.id = occurrence_id
      and (not o.is_hidden or o.author_id = auth.uid() or public.is_moderator())
  ));

-- Moderador também pode apagar a foto (arquivo) de demanda removida.
drop policy if exists "moderador apaga foto" on storage.objects;
create policy "moderador apaga foto" on storage.objects for delete
  using (bucket_id = 'occurrence-photos' and public.is_moderator());

-- ---------- 7. RLS: registro de moderação ----------
alter table public.moderation_log enable row level security;

-- Só moderador/master lê o histórico.
drop policy if exists "moderacao le o log" on public.moderation_log;
create policy "moderacao le o log" on public.moderation_log for select
  using (public.is_moderator());

-- Só moderador/master escreve, e sempre em nome próprio.
-- Sem policy de update/delete: o histórico não se apaga pelo site.
drop policy if exists "moderacao escreve o log" on public.moderation_log;
create policy "moderacao escreve o log" on public.moderation_log for insert
  with check (public.is_moderator() and actor_id = auth.uid());

-- ---------- 8. Gatilho de proteção ----------
-- Impede: trocar o autor da demanda; morador comum mexer nos
-- campos de ocultação (se desocultar sozinho, por exemplo).
-- auth.uid() nulo = SQL Editor (você, Andre): liberado.
create or replace function public.protect_occurrence_moderation()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  if auth.uid() is null then
    return new;
  end if;
  if new.author_id is distinct from old.author_id then
    raise exception 'Não é permitido trocar o autor da demanda.';
  end if;
  if not public.is_moderator() then
    if new.is_hidden is distinct from old.is_hidden
       or new.hidden_reason is distinct from old.hidden_reason
       or new.hidden_at is distinct from old.hidden_at
       or new.hidden_by is distinct from old.hidden_by then
      raise exception 'Apenas a moderação pode ocultar ou reexibir demandas.';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists protect_occurrence_moderation on public.occurrences;
create trigger protect_occurrence_moderation
  before update on public.occurrences
  for each row execute function public.protect_occurrence_moderation();

-- ---------- 9. GRANTs ----------
-- RLS filtra linha a linha, mas sem GRANT o PostgREST nega tudo.
grant select, insert, update, delete on public.user_roles to authenticated;
grant select, insert on public.moderation_log to authenticated;

-- ============================================================
-- PASSO FINAL — virar MASTER (Andre)
-- Troque o e-mail abaixo pelo e-mail que você usou no cadastro
-- do site e rode este bloco. Se ainda não criou a conta, crie
-- primeiro no site, depois rode só este bloco.
-- ============================================================
insert into public.user_roles (user_id, role)
select u.id, 'master'
from auth.users u
where lower(u.email) = lower('TROQUE-PELO-SEU-EMAIL@exemplo.com')
on conflict (user_id) do update set role = 'master', updated_at = now();

-- Conferência (opcional): deve listar você como master.
-- select p.display_name, u.email, r.role
-- from public.user_roles r
-- join public.profiles p on p.id = r.user_id
-- join auth.users u on u.id = r.user_id;
