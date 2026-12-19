-- Fase 10 (backup): as políticas de storage.objects não entram no dump (o schema storage é gerenciado pelo
-- Supabase). Esta função devolve o SQL que as recria; o backup a chama com a service_role e guarda o resultado.
create function public.ddl_politicas_storage()
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(string_agg(
    format('drop policy if exists %I on storage.%I;', policyname, tablename) || E'\n' ||
    format('create policy %I on storage.%I as %s for %s to %s', policyname, tablename, permissive, cmd,
      array_to_string(array(select quote_ident(r) from unnest(roles) r), ', ')) ||
    coalesce(' using (' || qual || ')', '') ||
    coalesce(' with check (' || with_check || ')', '') || ';',
    E'\n' order by tablename, policyname), '')
  from pg_policies
  where schemaname = 'storage'
$$;
revoke all on function public.ddl_politicas_storage() from public, anon, authenticated;
grant execute on function public.ddl_politicas_storage() to service_role;
