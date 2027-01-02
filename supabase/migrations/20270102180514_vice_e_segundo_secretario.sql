-- Vice-presidente e 2º secretário da UMP, com as mesmas permissões do presidente e do secretário.
-- A equivalência fica em um só lugar (privado.papel_base): políticas, RPCs e avisos por e-mail continuam citando
-- só o papel titular e valem também para o equivalente. Na federação, esses cargos seguem usando mesa_federacao.

alter type public.papel add value 'vice_presidente_ump' after 'presidente_ump';
alter type public.papel add value 'segundo_secretario_ump' after 'secretario_ump';

-- Compara como texto: valor novo de enum não pode ser usado na mesma transação que o cria.
create function privado.papel_base(p public.papel)
returns public.papel
language sql
immutable
set search_path = ''
as $$
  select case p::text
    when 'vice_presidente_ump' then 'presidente_ump'::public.papel
    when 'segundo_secretario_ump' then 'secretario_ump'::public.papel
    else p
  end
$$;
revoke all on function privado.papel_base(public.papel) from public;

create or replace function privado.tem_papel(p_ump uuid, p_papeis public.papel[])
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
      and privado.papel_base(v.papel) = any (p_papeis)
      and v.encerrado_em is null
      and v.inicio <= privado.hoje()
      and (v.fim is null or v.fim >= privado.hoje())
  )
$$;

create or replace function privado.destinatarios(p_ump uuid, p_papeis public.papel[])
returns table (perfil_id uuid, email text)
language sql
stable
security definer
set search_path = ''
as $$
  select distinct p.id, p.email
  from public.vinculos v
  join public.perfis p on p.id = v.perfil_id
  where p.status = 'ativo'
    and v.ump_id is not distinct from p_ump
    and privado.papel_base(v.papel) = any (p_papeis)
    and v.encerrado_em is null
    and v.inicio <= privado.hoje()
    and (v.fim is null or v.fim >= privado.hoje())
    and p.email <> ''
$$;
