-- Fase 1: perfis, UMPs, vínculos (papéis), funções de papel, RLS e auditoria.
--
-- Princípios:
--   * Toda tabela nasce com RLS e grants explícitos (tabelas novas não são expostas sozinhas na Data API).
--   * Funções auxiliares SECURITY DEFINER ficam no schema `privado`, que não é exposto pela API.
--   * As únicas funções SECURITY DEFINER em `public` são RPCs que validam o papel por dentro.
--   * Usuário pendente ou bloqueado não passa em nenhuma política de dados internos.

-- ---------------------------------------------------------------------------
-- Tipos
-- ---------------------------------------------------------------------------
create type public.status_perfil as enum ('pendente', 'ativo', 'bloqueado');

create type public.papel as enum (
  'admin_federacao',
  'tesoureiro_federacao',
  'mesa_federacao',
  'presidente_ump',
  'secretario_ump',
  'tesoureiro_ump',
  'socio'
);

create type public.status_ump as enum ('ativa', 'desativada');

-- ---------------------------------------------------------------------------
-- Schema privado (não exposto na API)
-- ---------------------------------------------------------------------------
create schema if not exists privado;
revoke all on schema privado from public;
grant usage on schema privado to authenticated;

-- Data de hoje no fuso da federação.
create function privado.hoje()
returns date
language sql
stable
set search_path = ''
as $$
  select (now() at time zone 'America/Fortaleza')::date
$$;

create function privado.eh_papel_federacao(p public.papel)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select p in ('admin_federacao', 'tesoureiro_federacao', 'mesa_federacao')
$$;

-- ---------------------------------------------------------------------------
-- Tabelas
-- ---------------------------------------------------------------------------
create table public.perfis (
  id uuid primary key references auth.users (id) on delete cascade,
  nome text not null default '' check (length(nome) <= 200),
  email text not null check (length(email) <= 320),
  status public.status_perfil not null default 'pendente',
  termo_aceito_em timestamptz,
  termo_versao text check (length(termo_versao) <= 20),
  criado_em timestamptz not null default now(),
  criado_por uuid
);
comment on table public.perfis is 'Um perfil por usuário do Auth. Status muda só pelas RPCs do administrador.';

create table public.umps (
  id uuid primary key default gen_random_uuid(),
  nome text not null check (length(nome) between 2 and 120),
  igreja text not null default '' check (length(igreja) <= 200),
  cidade text not null check (length(cidade) between 2 and 120),
  codigo_ibge text check (codigo_ibge ~ '^25[0-9]{5}$'),
  data_organizacao date,
  status public.status_ump not null default 'ativa',
  logo_path text,
  redes_sociais jsonb not null default '{}'::jsonb check (jsonb_typeof(redes_sociais) = 'object'),
  criado_em timestamptz not null default now(),
  criado_por uuid references public.perfis (id) on delete set null,
  unique (nome, cidade)
);
comment on table public.umps is 'UMPs locais. Desativada = somente leitura, histórico preservado.';

create table public.vinculos (
  id uuid primary key default gen_random_uuid(),
  perfil_id uuid not null references public.perfis (id) on delete cascade,
  ump_id uuid references public.umps (id) on delete restrict,
  papel public.papel not null,
  inicio date not null,
  fim date,
  encerrado_em timestamptz,
  criado_em timestamptz not null default now(),
  criado_por uuid references public.perfis (id) on delete set null,
  constraint vinculos_periodo check (fim is null or fim >= inicio),
  -- Papel de federação não tem UMP; papel de UMP exige UMP.
  constraint vinculos_escopo check (privado.eh_papel_federacao(papel) = (ump_id is null))
);
comment on column public.vinculos.fim is 'Último dia da gestão (inclusivo). Nulo = sem prazo.';
comment on column public.vinculos.encerrado_em is 'Revogação imediata pelo administrador.';
create index vinculos_perfil_idx on public.vinculos (perfil_id);
create index vinculos_ump_idx on public.vinculos (ump_id);

create table public.auditoria (
  id uuid primary key default gen_random_uuid(),
  perfil_id uuid,
  acao text not null,
  tabela text not null,
  registro_id uuid,
  antes jsonb,
  depois jsonb,
  criado_em timestamptz not null default now(),
  criado_por uuid
);
create index auditoria_registro_idx on public.auditoria (tabela, registro_id);

-- ---------------------------------------------------------------------------
-- Funções de papel (usadas nas políticas)
-- ---------------------------------------------------------------------------
-- Vínculo vale hoje: começou, não passou do fim, não foi encerrado, e o perfil está ativo.
create function privado.tem_papel(p_ump uuid, p_papeis public.papel[])
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.vinculos v
    join public.perfis p on p.id = v.perfil_id
    where v.perfil_id = (select auth.uid())
      and p.status = 'ativo'
      and v.ump_id = p_ump
      and v.papel = any (p_papeis)
      and v.encerrado_em is null
      and v.inicio <= privado.hoje()
      and (v.fim is null or v.fim >= privado.hoje())
  )
$$;

create function privado.eh_federacao(p_papeis public.papel[])
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.vinculos v
    join public.perfis p on p.id = v.perfil_id
    where v.perfil_id = (select auth.uid())
      and p.status = 'ativo'
      and v.ump_id is null
      and v.papel = any (p_papeis)
      and v.encerrado_em is null
      and v.inicio <= privado.hoje()
      and (v.fim is null or v.fim >= privado.hoje())
  )
$$;

create function privado.eh_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select privado.eh_federacao(array['admin_federacao']::public.papel[])
$$;

revoke all on all functions in schema privado from public;
grant execute on function privado.hoje() to authenticated;
grant execute on function privado.eh_papel_federacao(public.papel) to authenticated;
grant execute on function privado.tem_papel(uuid, public.papel[]) to authenticated;
grant execute on function privado.eh_federacao(public.papel[]) to authenticated;
grant execute on function privado.eh_admin() to authenticated;

-- ---------------------------------------------------------------------------
-- Triggers: criado_por/criado_em, auditoria, perfil automático
-- ---------------------------------------------------------------------------
create function privado.carimbar_criacao()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    new.criado_em := now();
    new.criado_por := coalesce((select auth.uid()), new.criado_por);
  else
    new.criado_em := old.criado_em;
    new.criado_por := old.criado_por;
  end if;
  return new;
end;
$$;

create trigger umps_carimbo before insert or update on public.umps
  for each row execute function privado.carimbar_criacao();
create trigger vinculos_carimbo before insert or update on public.vinculos
  for each row execute function privado.carimbar_criacao();
create trigger perfis_carimbo before insert or update on public.perfis
  for each row execute function privado.carimbar_criacao();

create function privado.auditar()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.auditoria (perfil_id, acao, tabela, registro_id, antes, depois, criado_por)
  values (
    (select auth.uid()),
    lower(tg_op),
    tg_table_name,
    case when tg_op = 'DELETE' then old.id else new.id end,
    case when tg_op in ('UPDATE', 'DELETE') then to_jsonb(old) end,
    case when tg_op in ('INSERT', 'UPDATE') then to_jsonb(new) end,
    (select auth.uid())
  );
  return null;
end;
$$;

create trigger perfis_auditoria after insert or update or delete on public.perfis
  for each row execute function privado.auditar();
create trigger vinculos_auditoria after insert or update or delete on public.vinculos
  for each row execute function privado.auditar();

-- Todo usuário novo do Auth vira perfil pendente.
create function privado.criar_perfil()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.perfis (id, email, nome, criado_por)
  values (
    new.id,
    coalesce(new.email, ''),
    -- Nome só para exibição; nunca usado em decisão de acesso.
    left(coalesce(new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name', ''), 200),
    new.id
  );
  return new;
end;
$$;

create trigger ao_criar_usuario after insert on auth.users
  for each row execute function privado.criar_perfil();

revoke all on function privado.carimbar_criacao() from public;
revoke all on function privado.auditar() from public;
revoke all on function privado.criar_perfil() from public;

-- ---------------------------------------------------------------------------
-- RLS e grants
-- ---------------------------------------------------------------------------
alter table public.perfis enable row level security;
alter table public.umps enable row level security;
alter table public.vinculos enable row level security;
alter table public.auditoria enable row level security;

revoke all on public.perfis, public.umps, public.vinculos, public.auditoria from anon, authenticated;

-- perfis: cada um lê o seu; o admin lê todos. Gravação só por RPC.
grant select on public.perfis to authenticated;
create policy perfis_ler on public.perfis for select to authenticated
  using (id = (select auth.uid()) or (select privado.eh_admin()));

-- umps: leitura pública (páginas sem login); gravação só do admin.
grant select on public.umps to anon, authenticated;
grant insert, update on public.umps to authenticated;
create policy umps_ler on public.umps for select to anon, authenticated using (true);
create policy umps_inserir on public.umps for insert to authenticated
  with check ((select privado.eh_admin()));
create policy umps_alterar on public.umps for update to authenticated
  using ((select privado.eh_admin()))
  with check ((select privado.eh_admin()));

-- vinculos: cada um lê os seus; o admin lê todos. Gravação só por RPC.
grant select on public.vinculos to authenticated;
create policy vinculos_ler on public.vinculos for select to authenticated
  using (perfil_id = (select auth.uid()) or (select privado.eh_admin()));

-- auditoria: só o admin lê. Ninguém grava pelo cliente (só o trigger).
grant select on public.auditoria to authenticated;
create policy auditoria_ler on public.auditoria for select to authenticated
  using ((select privado.eh_admin()));

-- ---------------------------------------------------------------------------
-- RPCs
-- ---------------------------------------------------------------------------
create function public.aceitar_termo(p_versao text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if (select auth.uid()) is null then
    raise exception 'não autenticado' using errcode = '42501';
  end if;
  if p_versao is null or length(p_versao) not between 1 and 20 then
    raise exception 'versão do termo inválida' using errcode = '22023';
  end if;
  update public.perfis
     set termo_aceito_em = now(), termo_versao = p_versao
   where id = (select auth.uid());
end;
$$;

create function public.alocar_usuario(
  p_perfil uuid,
  p_papel public.papel,
  p_ump uuid default null,
  p_inicio date default null,
  p_fim date default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_inicio date := coalesce(p_inicio, privado.hoje());
  v_id uuid;
begin
  if not privado.eh_admin() then
    raise exception 'acesso negado' using errcode = '42501';
  end if;
  if p_perfil = (select auth.uid()) then
    raise exception 'ninguém altera o próprio papel' using errcode = '42501';
  end if;
  if not exists (select 1 from public.perfis where id = p_perfil) then
    raise exception 'perfil não encontrado' using errcode = 'P0002';
  end if;
  if p_ump is not null and not exists (
    select 1 from public.umps where id = p_ump and status = 'ativa'
  ) then
    raise exception 'UMP inexistente ou desativada' using errcode = '22023';
  end if;
  if exists (
    select 1 from public.vinculos v
    where v.perfil_id = p_perfil
      and v.papel = p_papel
      and v.ump_id is not distinct from p_ump
      and v.encerrado_em is null
      and (v.fim is null or v.fim >= v_inicio)
      and (p_fim is null or v.inicio <= p_fim)
  ) then
    raise exception 'já existe vínculo com esse papel no período' using errcode = '23505';
  end if;

  insert into public.vinculos (perfil_id, ump_id, papel, inicio, fim)
  values (p_perfil, p_ump, p_papel, v_inicio, p_fim)
  returning id into v_id;

  update public.perfis set status = 'ativo' where id = p_perfil and status <> 'ativo';
  return v_id;
end;
$$;

create function public.recusar_usuario(p_perfil uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not privado.eh_admin() then
    raise exception 'acesso negado' using errcode = '42501';
  end if;
  if p_perfil = (select auth.uid()) then
    raise exception 'ninguém altera o próprio papel' using errcode = '42501';
  end if;
  update public.perfis set status = 'bloqueado' where id = p_perfil;
  if not found then
    raise exception 'perfil não encontrado' using errcode = 'P0002';
  end if;
  update public.vinculos set encerrado_em = now()
   where perfil_id = p_perfil and encerrado_em is null;
end;
$$;

create function public.encerrar_vinculo(p_vinculo uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_perfil uuid;
begin
  if not privado.eh_admin() then
    raise exception 'acesso negado' using errcode = '42501';
  end if;
  select perfil_id into v_perfil from public.vinculos where id = p_vinculo;
  if v_perfil is null then
    raise exception 'vínculo não encontrado' using errcode = 'P0002';
  end if;
  if v_perfil = (select auth.uid()) then
    raise exception 'ninguém altera o próprio papel' using errcode = '42501';
  end if;
  update public.vinculos set encerrado_em = now()
   where id = p_vinculo and encerrado_em is null;
end;
$$;

-- Primeiro admin: só a service_role (script local `npm run admin:inicial`).
-- O usuário precisa ter entrado uma vez para o perfil existir.
create function public.definir_admin_inicial(p_email text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_perfil uuid;
  v_id uuid;
begin
  select id into v_perfil from public.perfis where lower(email) = lower(trim(p_email));
  if v_perfil is null then
    raise exception 'perfil não encontrado: a pessoa precisa entrar no app uma vez antes' using errcode = 'P0002';
  end if;
  update public.perfis set status = 'ativo' where id = v_perfil;
  select id into v_id from public.vinculos
   where perfil_id = v_perfil and papel = 'admin_federacao' and encerrado_em is null
     and (fim is null or fim >= privado.hoje());
  if v_id is null then
    insert into public.vinculos (perfil_id, ump_id, papel, inicio)
    values (v_perfil, null, 'admin_federacao', privado.hoje())
    returning id into v_id;
  end if;
  return v_id;
end;
$$;

revoke all on function public.aceitar_termo(text) from public, anon, authenticated;
revoke all on function public.alocar_usuario(uuid, public.papel, uuid, date, date) from public, anon, authenticated;
revoke all on function public.recusar_usuario(uuid) from public, anon, authenticated;
revoke all on function public.encerrar_vinculo(uuid) from public, anon, authenticated;
revoke all on function public.definir_admin_inicial(text) from public, anon, authenticated;

grant execute on function public.aceitar_termo(text) to authenticated;
grant execute on function public.alocar_usuario(uuid, public.papel, uuid, date, date) to authenticated;
grant execute on function public.recusar_usuario(uuid) to authenticated;
grant execute on function public.encerrar_vinculo(uuid) to authenticated;
grant execute on function public.definir_admin_inicial(text) to service_role;
