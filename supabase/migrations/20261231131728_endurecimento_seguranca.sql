-- Endurecimento após a revisão de segurança de 31/12/2026.
--   1. Visitante sem login lê só as colunas que o site usa (antes: também quem criou e quem registrou o consentimento).
--   2. Diretoria publicada fica visível ao público só durante a gestão (LGPD: mínimo necessário).
--   3. Sócio bloqueado ou sem vínculo vigente não lê mais o próprio cadastro nem as próprias cobranças.
--   4. Publicação, alteração e exclusão de documentos entram na auditoria.
--   5. Limite de arquivos enviados e nunca registrados em `envios` (o plano gratuito tem 1 GB de Storage).

-- 1. Colunas públicas --------------------------------------------------------
revoke select on public.umps, public.diretorias, public.programacoes, public.documentos from anon;
grant select (id, nome, igreja, cidade, codigo_ibge, data_organizacao, status, logo_path, redes_sociais)
  on public.umps to anon;
grant select (id, ump_id, nome, cargo, ordem, instagram, foto_path, gestao_inicio, gestao_fim, publicar, consentimento_em)
  on public.diretorias to anon;
grant select (id, ump_id, titulo, descricao, inicio, fim, local, responsavel, visibilidade, imagem_path, cancelada, criado_em)
  on public.programacoes to anon;
grant select (id, titulo, descricao, categoria, tipo, path, url, mime, tamanho_bytes, versao, data_versao, gtsi, publico, criado_em)
  on public.documentos to anon;

-- 2. Diretoria pública só na gestão vigente -----------------------------------
-- `privado` não é acessível ao anônimo; por isso a data de Fortaleza vai escrita aqui.
drop policy diretorias_ler_publico on public.diretorias;
create policy diretorias_ler_publico on public.diretorias for select to anon
  using (
    publicar
    and gestao_inicio <= (now() at time zone 'America/Fortaleza')::date
    and (gestao_fim is null or gestao_fim >= (now() at time zone 'America/Fortaleza')::date)
  );
drop policy diretorias_ler on public.diretorias;
create policy diretorias_ler on public.diretorias for select to authenticated
  using (
    (publicar and gestao_inicio <= privado.hoje() and (gestao_fim is null or gestao_fim >= privado.hoje()))
    or (select privado.eh_admin())
    or (ump_id is not null and privado.tem_papel(ump_id, enum_range(null::public.papel)))
  );

-- 3. O próprio sócio precisa de vínculo vigente e perfil ativo -----------------
drop policy socios_ler on public.socios;
create policy socios_ler on public.socios for select to authenticated
  using (
    privado.tem_papel(ump_id, array['secretario_ump', 'presidente_ump', 'tesoureiro_ump']::public.papel[])
    or (perfil_id = (select auth.uid()) and (select privado.tem_vinculo()))
  );

create or replace function privado.eh_proprio_socio(p_socio uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select privado.tem_vinculo()
     and exists (select 1 from public.socios where id = p_socio and perfil_id = (select auth.uid()))
$$;

-- 4. Auditoria dos documentos (só o admin lê, pela regra geral de auditoria_ler) --
create trigger documentos_auditoria after insert or update or delete on public.documentos
  for each row execute function privado.auditar();

-- 5. Até 20 arquivos sem registro por UMP em 24 h ------------------------------
create or replace function privado.pode_gravar_envio(p_nome text)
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
    and not exists (select 1 from public.envios where id = v_partes[2]::uuid)
    and (
      select count(*) from storage.objects o
       where o.bucket_id = 'envios'
         and o.name like v_partes[1] || '/%'
         and o.created_at > now() - interval '24 hours'
         and not exists (select 1 from public.envios e where e.path = o.name)
    ) < 20;
end;
$$;
