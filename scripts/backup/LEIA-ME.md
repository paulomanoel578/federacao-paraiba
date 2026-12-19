# Backup e restauração

## O que o backup guarda (toda semana, domingo de madrugada)
Workflow `Manutenção` (GitHub Actions), arquivo `backup-AAAA-MM-DD.tar.gz.gpg` no repositório privado
`federacao-paraiba-backups`, que guarda as **últimas 8 semanas**. Criptografado com AES-256: sem a `BACKUP_SENHA`,
o arquivo não abre. **Guarde a BACKUP_SENHA também fora do GitHub** (por exemplo, num cofre de senhas da diretoria):
se ela se perder, os backups ficam inúteis.

Conteúdo: `roles.sql`, `schema.sql`, `data.sql` (banco), `storage-politicas.sql` (políticas dos arquivos), `storage/`
(todos os arquivos) e `gerado-em.txt`. Ficam de fora, de propósito: sessões, tokens e logs de acesso do login (depois
de restaurar, cada pessoa entra de novo) e tabelas internas do Storage.

## Testar a restauração (no computador, com o Supabase local)
```
BACKUP_SENHA='...' bash scripts/backup/testar-restauracao.sh backup-AAAA-MM-DD.tar.gz.gpg
npm run db:reset && npm run semear:local   # volta o banco local ao normal
```
O teste zera o banco local como um projeto novo, restaura e confere: (1) a contagem de cada tabela; (2) que
permissões, políticas, RLS e agendamentos ficaram **idênticos** aos de um banco montado pelas migrations. Rodar
`npm run verificar:isolamento` logo depois confirma, pela API, que o isolamento continua valendo.
Primeiro teste: 19/12/2026, com dados fictícios (42 tabelas, 124 linhas, 1.570 itens de segurança iguais; isolamento ok).

## Restaurar em produção (desastre)
1. Criar um projeto Supabase novo (Free, São Paulo). **Não** rodar as migrations nele.
2. Decifrar: `gpg -d -o backup.tar.gz backup-AAAA-MM-DD.tar.gz.gpg` e extrair: `tar -xzf backup.tar.gz`.
3. Com a string de conexão do projeto novo (Settings > Database, modo *Session*), numa máquina com `psql`:
   ```
   psql --single-transaction -v ON_ERROR_STOP=1 \
     -f scripts/backup/pre-restauracao.sql -f roles.sql -f schema.sql \
     -c 'SET session_replication_role = replica' -f data.sql --dbname '<conexão>'
   psql --single-transaction -v ON_ERROR_STOP=1 -f storage-politicas.sql \
     -f scripts/backup/pos-restauracao.sql --dbname '<conexão>'
   ```
   O `pre-restauracao.sql` é obrigatório: sem ele, funções e tabelas restauradas ficariam abertas a anon/authenticated.
4. Arquivos: `SUPABASE_URL=<novo> SUPABASE_SECRET_KEY=<nova> node scripts/backup/restaurar-storage.mjs storage`.
5. Refazer o que não vai no backup: segredos do Vault e da Edge Function (ver `scripts/apps-script/LEIA-ME.md`),
   provedor Google e URLs do login, e as variáveis da Vercel apontando para o projeto novo.
6. Rodar a "fotografia" `scripts/backup/privilegios.sql` no projeto novo e num banco local montado pelas migrations
   e comparar (devem ser iguais).
