-- Fase 7: biblioteca de documentos, GTSI e envios das UMPs à federação.
-- Documentos: o admin da federação publica arquivos e links por categoria. Público = aparece em Downloads sem login;
-- os demais, para qualquer pessoa com vínculo. O GTSI é um documento marcado `gtsi` (o app exibe o arquivo oficial
-- enviado pelo admin; nada do conteúdo é transcrito no código).
-- Envios: presidente ou secretário da UMP envia um arquivo; admin e mesa marcam recebido ou devolvido (com observação).
-- Envio não se altera nem se apaga: devolvido, a UMP envia de novo (reenvio_de aponta o anterior).
-- Tipo e tamanho dos arquivos vêm do Storage (servidor), não do cliente.

-- ---------------------------------------------------------------------------
-- Documentos
-- ---------------------------------------------------------------------------
create type public.tipo_documento as enum ('arquivo', 'link');

create table public.documentos (
  id uuid primary key default gen_random_uuid(),
  titulo text not null check (char_length(btrim(titulo)) between 3 and 150),
  descricao text check (char_length(descricao) <= 1000),
  categoria text not null check (char_length(btrim(categoria)) between 2 and 40),
  tipo public.tipo_documento not null,
  path text,
  url text check (url ~ '^https://[^\s]+$' and char_length(url) <= 500),
  mime text,
  tamanho_bytes integer,
  versao text check (char_length(versao) <= 40),
  data_versao date,
  gtsi boolean not null default false,
  publico boolean not null default false,
  criado_em timestamptz not null default now(),
  criado_por uuid references public.perfis (id) on delete set null,
  constraint documentos_tipo check (
    (tipo = 'arquivo' and url is null and path is not null) or (tipo = 'link' and url is not null and path is null)
  ),
  constraint documentos_caminho check (path is null or path ~ ('^' || id::text || '\.(pdf|pptx|docx|xlsx)$')),
  constraint documentos_gtsi check (not gtsi or (tipo = 'arquivo' and data_versao is not null))
);
create index documentos_categoria_idx on public.documentos (categoria, titulo);
create index documentos_gtsi_idx on public.documentos (data_versao desc) where gtsi;
comment on table public.documentos is 'Biblioteca da federação. gtsi = versão oficial do GTSI enviada pelo admin.';

create trigger documentos_carimbo before insert or update on public.documentos
  for each row execute function privado.carimbar_criacao();

-- Tipo e tamanho do arquivo lidos do Storage; o arquivo precisa existir.
create function privado.documentos_arquivo()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_obj storage.objects;
begin
  new.titulo := btrim(new.titulo);
  new.categoria := btrim(new.categoria);
  new.descricao := nullif(btrim(new.descricao), '');
  if new.path is null then
    new.mime := null;
    new.tamanho_bytes := null;
    return new;
  end if;
  if tg_op = 'UPDATE' and new.path is not distinct from old.path then
    new.mime := old.mime;
    new.tamanho_bytes := old.tamanho_bytes;
    return new;
  end if;
  select * into v_obj from storage.objects where bucket_id = 'documentos' and name = new.path;
  if not found then
    raise exception 'Arquivo não encontrado no armazenamento' using errcode = '22023';
  end if;
  new.mime := v_obj.metadata ->> 'mimetype';
  new.tamanho_bytes := (v_obj.metadata ->> 'size')::integer;
  if new.gtsi and new.mime <> 'application/pdf' then
    raise exception 'O GTSI precisa ser um PDF' using errcode = '22023';
  end if;
  return new;
end;
$$;
revoke all on function privado.documentos_arquivo() from public;
create trigger documentos_arquivo before insert or update on public.documentos
  for each row execute function privado.documentos_arquivo();

alter table public.documentos enable row level security;
revoke all on public.documentos from anon, authenticated;
grant select on public.documentos to anon, authenticated;
grant insert (id, titulo, descricao, categoria, tipo, path, url, versao, data_versao, gtsi, publico)
  on public.documentos to authenticated;
grant update (titulo, descricao, categoria, path, url, versao, data_versao, publico) on public.documentos to authenticated;
grant delete on public.documentos to authenticated;

create policy documentos_ler_publico on public.documentos for select to anon using (publico);
create policy documentos_ler on public.documentos for select to authenticated
  using (publico or (select privado.tem_vinculo()));
create policy documentos_inserir on public.documentos for insert to authenticated
  with check ((select privado.eh_admin()));
create policy documentos_alterar on public.documentos for update to authenticated
  using ((select privado.eh_admin())) with check ((select privado.eh_admin()));
create policy documentos_excluir on public.documentos for delete to authenticated
  using ((select privado.eh_admin()));

-- Bucket privado. Arquivo: {documento_id}.{ext}. Ler: quem lê o documento que aponta para o arquivo.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('documentos', 'documentos', false, 20971520, array[
  'application/pdf',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

create policy documentos_arquivo_ler on storage.objects for select to anon, authenticated
  using (
    bucket_id = 'documentos'
    and exists (select 1 from public.documentos d where d.path = storage.objects.name)
  );
create policy documentos_arquivo_admin_ler on storage.objects for select to authenticated
  using (bucket_id = 'documentos' and (select privado.eh_admin()));
create policy documentos_arquivo_inserir on storage.objects for insert to authenticated
  with check (
    bucket_id = 'documentos' and (select privado.eh_admin())
    and name ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(pdf|pptx|docx|xlsx)$'
  );
create policy documentos_arquivo_excluir on storage.objects for delete to authenticated
  using (bucket_id = 'documentos' and (select privado.eh_admin()));

-- ---------------------------------------------------------------------------
-- Envios das UMPs à federação
-- ---------------------------------------------------------------------------
create type public.tipo_envio as enum ('relatorio_anual', 'estatistica', 'oficio', 'outro');
create type public.status_envio as enum ('enviado', 'recebido', 'devolvido');

create table public.envios (
  id uuid primary key default gen_random_uuid(),
  ump_id uuid not null references public.umps (id) on delete restrict,
  tipo public.tipo_envio not null,
  titulo text not null check (char_length(btrim(titulo)) between 3 and 150),
  ano smallint check (ano between 2000 and 2100),
  path text not null unique,
  mime text not null,
  tamanho_bytes integer not null,
  status public.status_envio not null default 'enviado',
  observacao text check (char_length(observacao) <= 1000),
  respondido_em timestamptz,
  respondido_por uuid references public.perfis (id) on delete set null,
  reenvio_de uuid references public.envios (id) on delete restrict,
  criado_em timestamptz not null default now(),
  criado_por uuid references public.perfis (id) on delete set null,
  constraint envios_devolvido_com_observacao check (status <> 'devolvido' or observacao is not null)
);
create index envios_ump_idx on public.envios (ump_id, criado_em desc);
create index envios_status_idx on public.envios (status, criado_em desc);
comment on table public.envios is 'Arquivos enviados pela UMP à federação. Não se alteram; devolvido = enviar de novo.';

create trigger envios_carimbo before insert or update on public.envios
  for each row execute function privado.carimbar_criacao();
create trigger envios_auditoria after insert or update on public.envios
  for each row execute function privado.auditar();
create trigger envios_nao_apagar before delete on public.envios
  for each row execute function privado.nao_apagar();

create function privado.pode_enviar(p_ump uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select privado.tem_papel(p_ump, array['presidente_ump', 'secretario_ump']::public.papel[]) and privado.ump_ativa(p_ump)
$$;
create function privado.recebe_envios()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select privado.eh_federacao(array['admin_federacao', 'mesa_federacao']::public.papel[])
$$;
revoke all on function privado.pode_enviar(uuid) from public;
revoke all on function privado.recebe_envios() from public;
grant execute on function privado.pode_enviar(uuid) to authenticated;
grant execute on function privado.recebe_envios() to authenticated;

alter table public.envios enable row level security;
revoke all on public.envios from anon, authenticated;
grant select on public.envios to authenticated;
create policy envios_ler on public.envios for select to authenticated
  using (
    privado.tem_papel(ump_id, array['presidente_ump', 'secretario_ump', 'tesoureiro_ump']::public.papel[])
    or (select privado.recebe_envios())
  );

-- Bucket privado. Arquivo: {ump_id}/{envio_id}.{ext}
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('envios', 'envios', false, 10485760, array[
  'application/pdf', 'image/jpeg', 'image/png',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

create function privado.pode_gravar_envio(p_nome text)
returns boolean
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_partes text[] := regexp_match(p_nome,
    '^([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})\.(pdf|jpg|png|docx|xlsx)$');
begin
  if v_partes is null then
    return false;
  end if;
  return privado.pode_enviar(v_partes[1]::uuid)
    and not exists (select 1 from public.envios where id = v_partes[2]::uuid);
end;
$$;
revoke all on function privado.pode_gravar_envio(text) from public;
grant execute on function privado.pode_gravar_envio(text) to authenticated;

-- Sem update nem delete: arquivo enviado não se substitui.
create policy envios_arquivo_ler on storage.objects for select to authenticated
  using (
    bucket_id = 'envios'
    and exists (select 1 from public.envios e where e.path = storage.objects.name)
  );
create policy envios_arquivo_inserir on storage.objects for insert to authenticated
  with check (bucket_id = 'envios' and privado.pode_gravar_envio(name));

-- ---------------------------------------------------------------------------
-- RPCs de envio
-- ---------------------------------------------------------------------------
create function public.registrar_envio(
  p_envio_id uuid,
  p_ump uuid,
  p_tipo public.tipo_envio,
  p_titulo text,
  p_ano integer,
  p_path text,
  p_reenvio_de uuid default null
)
returns public.envios
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_obj storage.objects;
  v_ant public.envios;
  v_linha public.envios;
begin
  if not privado.pode_enviar(p_ump) then
    raise exception 'Somente o presidente ou o secretário da UMP envia à federação' using errcode = '42501';
  end if;
  if p_path !~ ('^' || p_ump::text || '/' || p_envio_id::text || '\.(pdf|jpg|png|docx|xlsx)$') then
    raise exception 'Caminho do arquivo não corresponde ao envio' using errcode = '22023';
  end if;
  select * into v_obj from storage.objects where bucket_id = 'envios' and name = p_path;
  if not found then
    raise exception 'Arquivo não encontrado no armazenamento' using errcode = '22023';
  end if;
  if p_reenvio_de is not null then
    select * into v_ant from public.envios where id = p_reenvio_de;
    if not found or v_ant.ump_id <> p_ump or v_ant.status <> 'devolvido' then
      raise exception 'Só se reenvia um envio devolvido da própria UMP' using errcode = '22023';
    end if;
  end if;
  insert into public.envios (id, ump_id, tipo, titulo, ano, path, mime, tamanho_bytes, reenvio_de)
  values (p_envio_id, p_ump, p_tipo, btrim(p_titulo), p_ano, p_path,
          coalesce(v_obj.metadata ->> 'mimetype', ''), coalesce((v_obj.metadata ->> 'size')::integer, 0), p_reenvio_de)
  returning * into v_linha;
  return v_linha;
end;
$$;

create function public.responder_envio(p_envio_id uuid, p_status public.status_envio, p_observacao text default null)
returns public.envios
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_linha public.envios;
begin
  if not privado.recebe_envios() then
    raise exception 'Somente o admin ou a mesa da federação responde envios' using errcode = '42501';
  end if;
  if p_status = 'enviado' then
    raise exception 'Responda com recebido ou devolvido' using errcode = '22023';
  end if;
  if p_status = 'devolvido' and char_length(btrim(coalesce(p_observacao, ''))) < 3 then
    raise exception 'Explique o motivo da devolução' using errcode = '22023';
  end if;
  update public.envios
     set status = p_status, observacao = nullif(left(btrim(coalesce(p_observacao, '')), 1000), ''),
         respondido_em = now(), respondido_por = (select auth.uid())
   where id = p_envio_id and status = 'enviado'
  returning * into v_linha;
  if v_linha.id is null then
    raise exception 'Só se responde envio aguardando resposta' using errcode = '55000';
  end if;
  return v_linha;
end;
$$;

revoke all on function public.registrar_envio(uuid, uuid, public.tipo_envio, text, integer, text, uuid) from public, anon, authenticated;
grant execute on function public.registrar_envio(uuid, uuid, public.tipo_envio, text, integer, text, uuid) to authenticated;
revoke all on function public.responder_envio(uuid, public.status_envio, text) from public, anon, authenticated;
grant execute on function public.responder_envio(uuid, public.status_envio, text) to authenticated;

-- ---------------------------------------------------------------------------
-- Auditoria: envios ficam com a UMP e com quem os recebe na federação.
-- ---------------------------------------------------------------------------
drop policy auditoria_ler on public.auditoria;
create policy auditoria_ler on public.auditoria for select to authenticated
  using (
    case
      when tabela = 'socios' then privado.tem_papel(
        coalesce((depois ->> 'ump_id')::uuid, (antes ->> 'ump_id')::uuid),
        array['presidente_ump', 'secretario_ump']::public.papel[])
      when tabela in ('lancamentos', 'comprovantes', 'cobrancas', 'config_contribuicao') then privado.tem_papel(
        coalesce((depois ->> 'ump_id')::uuid, (antes ->> 'ump_id')::uuid),
        array['presidente_ump', 'tesoureiro_ump']::public.papel[])
      when tabela = 'exercicios' then
        privado.tem_papel(
          coalesce((depois ->> 'ump_id')::uuid, (antes ->> 'ump_id')::uuid),
          array['presidente_ump', 'tesoureiro_ump']::public.papel[])
        or (select privado.eh_admin())
      when tabela = 'repasses' then
        privado.tem_papel(
          coalesce((depois ->> 'ump_id')::uuid, (antes ->> 'ump_id')::uuid),
          array['presidente_ump', 'tesoureiro_ump']::public.papel[])
        or (select privado.eh_federacao(array['admin_federacao', 'tesoureiro_federacao']::public.papel[]))
      when tabela = 'per_capita' then
        (select privado.eh_federacao(array['admin_federacao', 'tesoureiro_federacao']::public.papel[]))
      when tabela = 'envios' then
        privado.tem_papel(
          coalesce((depois ->> 'ump_id')::uuid, (antes ->> 'ump_id')::uuid),
          array['presidente_ump', 'secretario_ump']::public.papel[])
        or (select privado.recebe_envios())
      else (select privado.eh_admin())
    end
  );
