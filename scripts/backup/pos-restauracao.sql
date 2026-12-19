-- Depois de restaurar um backup: o dump não leva os agendamentos do pg_cron (nem os segredos do Vault).
-- Mesmos agendamentos da migration 20261219220000_emails.sql (cron.schedule com o mesmo nome substitui).
select cron.schedule('emails-enviar', '*/5 * * * *', 'select privado.acionar_envio_emails()');
select cron.schedule('emails-lembretes-per-capita', '0 11 * * *', 'select privado.lembrar_per_capita()');
-- Em produção, refazer também (SQL Editor):
--   select vault.create_secret('<url da função enviar-emails>', 'emails_url_funcao');
--   select vault.create_secret('<EMAIL_CRON_SEGREDO>', 'emails_segredo');
