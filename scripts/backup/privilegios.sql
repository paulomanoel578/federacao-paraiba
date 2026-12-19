-- "Fotografia" da segurança do banco (para comparar o restaurado com o montado pelas migrations).
select 'tabela', table_schema, table_name, grantee, privilege_type
  from information_schema.role_table_grants
 where table_schema in ('public', 'privado') and grantee in ('anon', 'authenticated', 'service_role', 'PUBLIC')
union all
select 'coluna', table_schema, table_name || '.' || column_name, grantee, privilege_type
  from information_schema.column_privileges
 where table_schema in ('public', 'privado') and grantee in ('anon', 'authenticated', 'service_role', 'PUBLIC')
union all
select 'funcao', n.nspname, p.proname || '(' || pg_get_function_identity_arguments(p.oid) || ')',
       case when a.grantee = 0 then 'PUBLIC' else a.grantee::regrole::text end, a.privilege_type
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
  cross join lateral aclexplode(coalesce(p.proacl, acldefault('f', p.proowner))) a
 where n.nspname in ('public', 'privado') and (a.grantee = 0 or a.grantee::regrole::text in ('anon', 'authenticated', 'service_role'))
union all
select 'politica', schemaname, tablename || ':' || policyname, array_to_string(roles, ','), cmd || ' ' || md5(coalesce(qual, '') || '|' || coalesce(with_check, ''))
  from pg_policies where schemaname in ('public', 'storage')
union all
select 'rls', n.nspname, c.relname, c.relrowsecurity::text, ''
  from pg_class c join pg_namespace n on n.oid = c.relnamespace
 where n.nspname in ('public', 'privado') and c.relkind = 'r'
union all
select 'cron', 'cron', jobname, schedule, md5(command) from cron.job
order by 1, 2, 3, 4, 5;
