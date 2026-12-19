-- Antes de restaurar num projeto novo: desliga as permissões automáticas que o Supabase dá a anon/authenticated/
-- service_role em tudo o que for criado. As migrations retiram essas permissões uma a uma, mas o dump só registra
-- diferenças em relação ao padrão do Postgres; sem este passo, funções e tabelas restauradas ficariam abertas.
-- O próprio schema.sql do backup recoloca, no fim, as permissões padrão originais.
alter default privileges for role postgres in schema public revoke all on tables from anon, authenticated, service_role;
alter default privileges for role postgres in schema public revoke all on sequences from anon, authenticated, service_role;
alter default privileges for role postgres in schema public revoke all on functions from anon, authenticated, service_role;
