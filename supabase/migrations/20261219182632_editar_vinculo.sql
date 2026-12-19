-- Editar um vínculo vigente sem encerrar (correção de papel, UMP ou período).
-- A linha é a mesma; o antes e o depois ficam na auditoria (trigger vinculos_auditoria).
create function public.editar_vinculo(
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
  if v.perfil_id = (select auth.uid()) then
    raise exception 'ninguém altera o próprio papel' using errcode = '42501';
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

revoke all on function public.editar_vinculo(uuid, public.papel, date, uuid, date) from public, anon, authenticated;
grant execute on function public.editar_vinculo(uuid, public.papel, date, uuid, date) to authenticated;
