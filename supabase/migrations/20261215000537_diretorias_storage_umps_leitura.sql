-- Fase 2: UMP desativada somente leitura, diretorias com consentimento e bucket público de imagens.

-- ---------------------------------------------------------------------------
-- UMP desativada = somente leitura
-- ---------------------------------------------------------------------------
-- Para as próximas tabelas da UMP: gravação só se a UMP estiver ativa.
create function privado.ump_ativa(p_ump uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.umps where id = p_ump and status = 'ativa')
$$;
revoke all on function privado.ump_ativa(uuid) from public;
grant execute on function privado.ump_ativa(uuid) to authenticated;

-- Na própria UMP desativada, a única alteração permitida é reativá-la.
create function privado.umps_somente_leitura()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if old.status = 'desativada' and new.status = 'desativada' then
    raise exception 'UMP desativada é somente leitura; reative-a para editar' using errcode = '55000';
  end if;
  if old.status = 'desativada' and new.status = 'ativa'
     and (to_jsonb(new) - 'status') is distinct from (to_jsonb(old) - 'status') then
    raise exception 'reative a UMP antes de editar outros campos' using errcode = '55000';
  end if;
  return new;
end;
$$;
revoke all on function privado.umps_somente_leitura() from public;

create trigger umps_somente_leitura before update on public.umps
  for each row execute function privado.umps_somente_leitura();

alter table public.umps alter column codigo_ibge set not null;

create trigger umps_auditoria after insert or update or delete on public.umps
  for each row execute function privado.auditar();

-- ---------------------------------------------------------------------------
-- Diretorias
-- ---------------------------------------------------------------------------
create table public.diretorias (
  id uuid primary key default gen_random_uuid(),
  ump_id uuid references public.umps (id) on delete restrict, -- nulo = federação
  nome text not null check (length(nome) between 2 and 120),
  cargo text not null check (length(cargo) between 2 and 80),
  ordem smallint not null default 0,
  instagram text check (instagram ~ '^[A-Za-z0-9._]{1,30}$'),
  foto_path text,
  gestao_inicio date not null,
  gestao_fim date,
  -- Publicar nome e foto exige consentimento registrado.
  publicar boolean not null default false,
  consentimento_em timestamptz,
  consentimento_por uuid references public.perfis (id) on delete set null,
  criado_em timestamptz not null default now(),
  criado_por uuid references public.perfis (id) on delete set null,
  constraint diretorias_gestao check (gestao_fim is null or gestao_fim >= gestao_inicio),
  constraint diretorias_publicar_exige_consentimento check (not publicar or consentimento_em is not null),
  -- Foto fica em bucket público: só existe com publicação autorizada.
  constraint diretorias_foto_exige_publicar check (foto_path is null or publicar)
);
create index diretorias_ump_idx on public.diretorias (ump_id);
comment on table public.diretorias is 'Diretorias da federação (ump_id nulo) e das UMPs. Público só com consentimento.';

create trigger diretorias_carimbo before insert or update on public.diretorias
  for each row execute function privado.carimbar_criacao();
create trigger diretorias_auditoria after insert or update or delete on public.diretorias
  for each row execute function privado.auditar();

-- Consentimento: carimbado pelo banco quando a publicação é ligada; limpo quando desligada.
create function privado.diretorias_consentimento()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.publicar and (tg_op = 'INSERT' or not old.publicar) then
    new.consentimento_em := now();
    new.consentimento_por := (select auth.uid());
  elsif not new.publicar then
    new.consentimento_em := null;
    new.consentimento_por := null;
  else
    new.consentimento_em := old.consentimento_em;
    new.consentimento_por := old.consentimento_por;
  end if;
  return new;
end;
$$;
revoke all on function privado.diretorias_consentimento() from public;
create trigger diretorias_consentimento before insert or update on public.diretorias
  for each row execute function privado.diretorias_consentimento();

-- Quem edita a diretoria: admin (federação e qualquer UMP); presidente e secretário (só a própria UMP ativa).
create function privado.pode_editar_diretoria(p_ump uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select privado.eh_admin()
      or (p_ump is not null
          and privado.ump_ativa(p_ump)
          and privado.tem_papel(p_ump, array['presidente_ump', 'secretario_ump']::public.papel[]))
$$;
revoke all on function privado.pode_editar_diretoria(uuid) from public;
grant execute on function privado.pode_editar_diretoria(uuid) to authenticated;

alter table public.diretorias enable row level security;
revoke all on public.diretorias from anon, authenticated;
grant select on public.diretorias to anon, authenticated;
grant insert, update, delete on public.diretorias to authenticated;

-- Público: só o que tem consentimento.
create policy diretorias_ler_publico on public.diretorias for select to anon
  using (publicar);
-- Interno: publicados, a diretoria da própria UMP (qualquer papel vigente) e tudo para o admin.
create policy diretorias_ler on public.diretorias for select to authenticated
  using (
    publicar
    or (select privado.eh_admin())
    or (ump_id is not null and privado.tem_papel(ump_id, enum_range(null::public.papel)))
  );
create policy diretorias_inserir on public.diretorias for insert to authenticated
  with check (privado.pode_editar_diretoria(ump_id));
create policy diretorias_alterar on public.diretorias for update to authenticated
  using (privado.pode_editar_diretoria(ump_id))
  with check (privado.pode_editar_diretoria(ump_id));
create policy diretorias_excluir on public.diretorias for delete to authenticated
  using (privado.pode_editar_diretoria(ump_id));

-- ---------------------------------------------------------------------------
-- Storage: bucket público só para logos e fotos com consentimento
-- Caminhos:  umps/{ump_id}/{arquivo}            (logo; só admin)
--            diretorias/{ump_id|federacao}/{arquivo}  (foto; quem edita a diretoria)
-- ---------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('publico', 'publico', true, 1048576, array['image/webp', 'image/jpeg', 'image/png'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

create function privado.pode_gravar_publico(p_nome text)
returns boolean
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  partes text[] := storage.foldername(p_nome);
begin
  if array_length(partes, 1) <> 2 then
    return false;
  end if;
  if partes[1] = 'umps' then
    return privado.eh_admin();
  end if;
  if partes[1] = 'diretorias' then
    if partes[2] = 'federacao' then
      return privado.eh_admin();
    end if;
    if partes[2] !~ '^[0-9a-f-]{36}$' then
      return false;
    end if;
    return privado.pode_editar_diretoria(partes[2]::uuid);
  end if;
  return false;
end;
$$;
revoke all on function privado.pode_gravar_publico(text) from public;
grant execute on function privado.pode_gravar_publico(text) to authenticated;

-- Leitura pública é pela URL do bucket público; estas políticas cobrem gravar e remover.
create policy publico_listar on storage.objects for select to authenticated
  using (bucket_id = 'publico' and privado.pode_gravar_publico(name));
create policy publico_inserir on storage.objects for insert to authenticated
  with check (bucket_id = 'publico' and privado.pode_gravar_publico(name));
create policy publico_alterar on storage.objects for update to authenticated
  using (bucket_id = 'publico' and privado.pode_gravar_publico(name))
  with check (bucket_id = 'publico' and privado.pode_gravar_publico(name));
create policy publico_excluir on storage.objects for delete to authenticated
  using (bucket_id = 'publico' and privado.pode_gravar_publico(name));
