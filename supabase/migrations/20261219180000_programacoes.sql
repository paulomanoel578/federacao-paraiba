-- Fase 6: programações (agenda da federação e das UMPs).
-- Quem edita (decidido em 19/12/2026): secretário e presidente da UMP; na federação (ump_id nulo), admin e mesa.
-- Quem lê: pública = qualquer pessoa, inclusive sem login; interna de UMP = quem tem vínculo com a UMP;
-- interna da federação = qualquer pessoa com vínculo ativo (aparece para todas as UMPs).
-- Cancelar mantém no calendário; apagar só corrige cadastro feito por engano (no mesmo dia).
-- Imagens ficam num bucket PRIVADO: o link assinado só sai para quem pode ver a programação.

create type public.visibilidade_programacao as enum ('publica', 'interna');

create table public.programacoes (
  id uuid primary key default gen_random_uuid(),
  ump_id uuid references public.umps (id) on delete restrict,
  titulo text not null check (char_length(btrim(titulo)) between 3 and 120),
  descricao text check (char_length(descricao) <= 2000),
  inicio timestamptz not null,
  fim timestamptz,
  local text check (char_length(local) <= 200),
  responsavel text check (char_length(responsavel) <= 120),
  visibilidade public.visibilidade_programacao not null default 'interna',
  imagem_path text,
  cancelada boolean not null default false,
  criado_em timestamptz not null default now(),
  criado_por uuid references public.perfis (id) on delete set null,
  constraint programacoes_periodo check (fim is null or fim >= inicio),
  -- A imagem só pode ser a da própria programação: {ump_id|federacao}/{id}.webp
  constraint programacoes_imagem check (
    imagem_path is null
    or imagem_path = coalesce(ump_id::text, 'federacao') || '/' || id::text || '.webp'
  )
);
create index programacoes_inicio_idx on public.programacoes (inicio);
create index programacoes_ump_inicio_idx on public.programacoes (ump_id, inicio);
comment on table public.programacoes is 'Agenda. ump_id nulo = programação da federação.';

create trigger programacoes_carimbo before insert or update on public.programacoes
  for each row execute function privado.carimbar_criacao();

-- ---------------------------------------------------------------------------
-- Funções de papel
-- ---------------------------------------------------------------------------
create function privado.pode_editar_programacao(p_ump uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select case
    when p_ump is null then privado.eh_federacao(array['admin_federacao', 'mesa_federacao']::public.papel[])
    else privado.tem_papel(p_ump, array['secretario_ump', 'presidente_ump']::public.papel[])
  end
$$;

create function privado.pode_ler_programacao(p_ump uuid, p_visibilidade public.visibilidade_programacao)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select case
    when p_visibilidade = 'publica' then true
    when p_ump is null then privado.tem_vinculo()
    else privado.tem_papel(p_ump, array['presidente_ump', 'secretario_ump', 'tesoureiro_ump', 'socio']::public.papel[])
  end
$$;
revoke all on function privado.pode_editar_programacao(uuid) from public;
revoke all on function privado.pode_ler_programacao(uuid, public.visibilidade_programacao) from public;
grant execute on function privado.pode_editar_programacao(uuid) to authenticated;
grant execute on function privado.pode_ler_programacao(uuid, public.visibilidade_programacao) to authenticated;

-- UMP desativada é somente leitura; a programação não muda de UMP.
create function privado.programacoes_validar()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_ump uuid := case when tg_op = 'DELETE' then old.ump_id else new.ump_id end;
begin
  if v_ump is not null and not privado.ump_ativa(v_ump) then
    raise exception 'UMP desativada: somente leitura' using errcode = '55000';
  end if;
  if tg_op = 'DELETE' then
    return old;
  end if;
  if tg_op = 'UPDATE' and new.ump_id is distinct from old.ump_id then
    raise exception 'A programação não muda de UMP' using errcode = '55000';
  end if;
  new.titulo := btrim(new.titulo);
  new.descricao := nullif(btrim(new.descricao), '');
  new.local := nullif(btrim(new.local), '');
  new.responsavel := nullif(btrim(new.responsavel), '');
  return new;
end;
$$;
revoke all on function privado.programacoes_validar() from public;
create trigger programacoes_validar before insert or update or delete on public.programacoes
  for each row execute function privado.programacoes_validar();

-- ---------------------------------------------------------------------------
-- RLS
-- ---------------------------------------------------------------------------
alter table public.programacoes enable row level security;
revoke all on public.programacoes from anon, authenticated;
grant select on public.programacoes to anon, authenticated;
grant insert (id, ump_id, titulo, descricao, inicio, fim, local, responsavel, visibilidade)
  on public.programacoes to authenticated;
grant update (titulo, descricao, inicio, fim, local, responsavel, visibilidade, imagem_path, cancelada)
  on public.programacoes to authenticated;
grant delete on public.programacoes to authenticated;

create policy programacoes_ler_publico on public.programacoes for select to anon
  using (visibilidade = 'publica');
create policy programacoes_ler on public.programacoes for select to authenticated
  using (privado.pode_ler_programacao(ump_id, visibilidade) or privado.pode_editar_programacao(ump_id));
create policy programacoes_inserir on public.programacoes for insert to authenticated
  with check (privado.pode_editar_programacao(ump_id));
create policy programacoes_alterar on public.programacoes for update to authenticated
  using (privado.pode_editar_programacao(ump_id))
  with check (privado.pode_editar_programacao(ump_id));
create policy programacoes_excluir on public.programacoes for delete to authenticated
  using (
    privado.pode_editar_programacao(ump_id)
    and (criado_em at time zone 'America/Fortaleza')::date = privado.hoje()
  );

-- ---------------------------------------------------------------------------
-- Storage: bucket privado de imagens das programações
-- Caminho: {ump_id|federacao}/{programacao_id}.webp
-- ---------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('programacoes', 'programacoes', false, 2097152, array['image/webp', 'image/jpeg', 'image/png'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

create function privado.pode_gravar_imagem_programacao(p_nome text)
returns boolean
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_partes text[] := regexp_match(p_nome,
    '^(federacao|[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})\.webp$');
  v_ump uuid;
begin
  if v_partes is null then
    return false;
  end if;
  select ump_id into v_ump from public.programacoes where id = v_partes[2]::uuid;
  if not found or coalesce(v_ump::text, 'federacao') <> v_partes[1] then
    return false;
  end if;
  return privado.pode_editar_programacao(v_ump) and (v_ump is null or privado.ump_ativa(v_ump));
end;
$$;
revoke all on function privado.pode_gravar_imagem_programacao(text) from public;
grant execute on function privado.pode_gravar_imagem_programacao(text) to authenticated;

-- Ler (gerar link assinado): quem lê a programação que aponta para o arquivo. A consulta passa pelo RLS de
-- programacoes do próprio usuário (anônimo só enxerga as públicas).
create policy programacoes_imagem_ler on storage.objects for select to anon, authenticated
  using (
    bucket_id = 'programacoes'
    and exists (select 1 from public.programacoes p where p.imagem_path = storage.objects.name)
  );
-- O editor também precisa enxergar o arquivo recém-enviado, antes de gravar imagem_path.
create policy programacoes_imagem_ler_editor on storage.objects for select to authenticated
  using (bucket_id = 'programacoes' and privado.pode_gravar_imagem_programacao(name));
create policy programacoes_imagem_inserir on storage.objects for insert to authenticated
  with check (bucket_id = 'programacoes' and privado.pode_gravar_imagem_programacao(name));
create policy programacoes_imagem_alterar on storage.objects for update to authenticated
  using (bucket_id = 'programacoes' and privado.pode_gravar_imagem_programacao(name))
  with check (bucket_id = 'programacoes' and privado.pode_gravar_imagem_programacao(name));
create policy programacoes_imagem_excluir on storage.objects for delete to authenticated
  using (bucket_id = 'programacoes' and privado.pode_gravar_imagem_programacao(name));

-- ---------------------------------------------------------------------------
-- Ligar o cadastro de sócio à conta (pendência da Fase 5).
-- A federação não lê nomes de sócios, então quem liga é o secretário da UMP (o admin continua podendo).
-- O secretário vê só as contas com vínculo de sócio na própria UMP.
-- ---------------------------------------------------------------------------
create function public.contas_de_socio(p_ump uuid)
returns table (perfil_id uuid, nome text, email text, socio_id uuid)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not privado.tem_papel(p_ump, array['secretario_ump']::public.papel[]) then
    raise exception 'Somente o secretário da UMP' using errcode = '42501';
  end if;
  return query
    select distinct p.id, p.nome, p.email, s.id
      from public.vinculos v
      join public.perfis p on p.id = v.perfil_id
      left join public.socios s on s.ump_id = p_ump and s.perfil_id = p.id
     where v.ump_id = p_ump and v.papel = 'socio' and p.status = 'ativo'
       and v.encerrado_em is null and v.inicio <= privado.hoje() and (v.fim is null or v.fim >= privado.hoje())
     order by p.nome;
end;
$$;

create or replace function public.ligar_socio_conta(p_socio_id uuid, p_perfil_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_ump uuid;
begin
  select ump_id into v_ump from public.socios where id = p_socio_id;
  if not found then
    raise exception 'Sócio não encontrado' using errcode = '42501';
  end if;
  if not (privado.eh_admin() or privado.tem_papel(v_ump, array['secretario_ump']::public.papel[])) then
    raise exception 'Somente o secretário da UMP ou o administrador liga sócio a conta' using errcode = '42501';
  end if;
  if p_perfil_id is not null and not exists (
    select 1 from public.vinculos v join public.perfis p on p.id = v.perfil_id
     where v.perfil_id = p_perfil_id and v.ump_id = v_ump and v.papel = 'socio' and p.status = 'ativo'
       and v.encerrado_em is null and v.inicio <= privado.hoje() and (v.fim is null or v.fim >= privado.hoje())
  ) then
    raise exception 'A conta precisa ter vínculo de sócio nesta UMP' using errcode = '22023';
  end if;
  -- Uma conta, um cadastro por UMP: desfaz a ligação anterior da mesma conta.
  if p_perfil_id is not null then
    update public.socios set perfil_id = null where ump_id = v_ump and perfil_id = p_perfil_id and id <> p_socio_id;
  end if;
  update public.socios set perfil_id = p_perfil_id where id = p_socio_id;
end;
$$;

revoke all on function public.contas_de_socio(uuid) from public, anon, authenticated;
grant execute on function public.contas_de_socio(uuid) to authenticated;
revoke all on function public.ligar_socio_conta(uuid, uuid) from public, anon, authenticated;
grant execute on function public.ligar_socio_conta(uuid, uuid) to authenticated;
