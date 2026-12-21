-- Papéis acumulados:
--   * alocar_usuario pode criar, junto com o cargo de UMP, o papel de sócio na mesma UMP (p_tambem_socio).
--   * O administrador pode dar, editar e encerrar os próprios papéis (decidido em 19/12/2026), menos o de
--     administrador: ninguém se tranca para fora nem prorroga o próprio mandato. Tudo fica na auditoria.

-- Novo parâmetro muda a assinatura; sem apagar a antiga, a chamada ficaria ambígua.
drop function public.alocar_usuario(uuid, public.papel, uuid, date, date);

create function public.alocar_usuario(
  p_perfil uuid,
  p_papel public.papel,
  p_ump uuid default null,
  p_inicio date default null,
  p_fim date default null,
  p_tambem_socio boolean default false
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
  if p_perfil = (select auth.uid()) and p_papel = 'admin_federacao' then
    raise exception 'ninguém altera o próprio papel de administrador' using errcode = '42501';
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

  -- Sócio é um vínculo à parte e sem fim: continua valendo quando o cargo termina.
  if p_tambem_socio and p_ump is not null and p_papel <> 'socio' and not exists (
    select 1 from public.vinculos v
    where v.perfil_id = p_perfil
      and v.papel = 'socio'
      and v.ump_id = p_ump
      and v.encerrado_em is null
      and (v.fim is null or v.fim >= v_inicio)
  ) then
    insert into public.vinculos (perfil_id, ump_id, papel, inicio)
    values (p_perfil, p_ump, 'socio', v_inicio);
  end if;

  update public.perfis set status = 'ativo' where id = p_perfil and status <> 'ativo';
  return v_id;
end;
$$;

revoke all on function public.alocar_usuario(uuid, public.papel, uuid, date, date, boolean) from public, anon, authenticated;
grant execute on function public.alocar_usuario(uuid, public.papel, uuid, date, date, boolean) to authenticated;

create or replace function public.editar_vinculo(
  p_vinculo uuid,
  p_papel public.papel,
  p_inicio date,
  p_ump uuid default null,
  p_fim date default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v public.vinculos;
begin
  if not privado.eh_admin() then
    raise exception 'acesso negado' using errcode = '42501';
  end if;
  select * into v from public.vinculos where id = p_vinculo for update;
  if not found then
    raise exception 'vínculo não encontrado' using errcode = 'P0002';
  end if;
  if v.perfil_id = (select auth.uid()) and 'admin_federacao' in (v.papel, p_papel) then
    raise exception 'ninguém altera o próprio papel de administrador' using errcode = '42501';
  end if;
  if v.encerrado_em is not null then
    raise exception 'vínculo encerrado não pode ser editado' using errcode = '22023';
  end if;
  -- Manter a UMP atual é permitido mesmo desativada; mudar, só para UMP ativa.
  if p_ump is not null and p_ump is distinct from v.ump_id and not exists (
    select 1 from public.umps where id = p_ump and status = 'ativa'
  ) then
    raise exception 'UMP inexistente ou desativada' using errcode = '22023';
  end if;
  if exists (
    select 1 from public.vinculos o
    where o.id <> v.id
      and o.perfil_id = v.perfil_id
      and o.papel = p_papel
      and o.ump_id is not distinct from p_ump
      and o.encerrado_em is null
      and (o.fim is null or o.fim >= p_inicio)
      and (p_fim is null or o.inicio <= p_fim)
  ) then
    raise exception 'já existe vínculo com esse papel no período' using errcode = '23505';
  end if;

  update public.vinculos
     set papel = p_papel, ump_id = p_ump, inicio = p_inicio, fim = p_fim
   where id = v.id;
end;
$$;

create or replace function public.encerrar_vinculo(p_vinculo uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v public.vinculos;
begin
  if not privado.eh_admin() then
    raise exception 'acesso negado' using errcode = '42501';
  end if;
  select * into v from public.vinculos where id = p_vinculo;
  if not found then
    raise exception 'vínculo não encontrado' using errcode = 'P0002';
  end if;
  if v.perfil_id = (select auth.uid()) and v.papel = 'admin_federacao' then
    raise exception 'ninguém altera o próprio papel de administrador' using errcode = '42501';
  end if;
  update public.vinculos set encerrado_em = now()
   where id = p_vinculo and encerrado_em is null;
end;
$$;
