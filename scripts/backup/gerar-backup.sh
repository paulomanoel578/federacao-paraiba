#!/usr/bin/env bash
# Gera um backup criptografado: banco (papéis, estrutura e dados) + arquivos do Storage.
# Variáveis: DB_URL, SUPABASE_URL, SUPABASE_SECRET_KEY, BACKUP_SENHA; SAIDA (pasta, padrão: backups).
# Resultado: $SAIDA/backup-AAAA-MM-DD.tar.gz.gpg (AES-256). Sem a BACKUP_SENHA, o arquivo não abre.
set -euo pipefail
: "${DB_URL:?defina DB_URL}" "${SUPABASE_URL:?defina SUPABASE_URL}" "${SUPABASE_SECRET_KEY:?defina SUPABASE_SECRET_KEY}" "${BACKUP_SENHA:?defina BACKUP_SENHA}"
SAIDA="${SAIDA:-backups}"
DATA="$(TZ=America/Fortaleza date +%F)"
TMP="$(mktemp -d)"
command -v cygpath >/dev/null && TMP="$(cygpath -m "$TMP")"  # Git Bash no Windows
trap 'rm -rf "$TMP"' EXIT
mkdir -p "$SAIDA"

npx supabase db dump --db-url "$DB_URL" -f "$TMP/roles.sql" --role-only
npx supabase db dump --db-url "$DB_URL" -f "$TMP/schema.sql"
# Fora dos dados: tabelas internas do Storage (não graváveis numa restauração) e sessões, tokens e logs de acesso
# do login (credenciais temporárias e IPs; depois de restaurar, cada pessoa entra de novo).
EXCLUIR=storage.buckets_vectors,storage.vector_indexes,storage.buckets_analytics,storage.iceberg_namespaces,storage.iceberg_tables,storage.bucket_lifecycle_states,storage.lifecycle_abandoned_artifacts,storage.s3_multipart_uploads,storage.s3_multipart_uploads_parts,auth.sessions,auth.refresh_tokens,auth.mfa_amr_claims,auth.flow_state,auth.one_time_tokens,auth.audit_log_entries,supabase_functions.hooks
npx supabase db dump --db-url "$DB_URL" -f "$TMP/data.sql" --use-copy --data-only -x "$EXCLUIR"
node scripts/backup/baixar-storage.mjs "$TMP/storage"
node scripts/backup/politicas-storage.mjs "$TMP/storage-politicas.sql"
TZ=America/Fortaleza date -Iseconds > "$TMP/gerado-em.txt"

(cd "$TMP" && tar -czf backup.tar.gz roles.sql schema.sql data.sql storage-politicas.sql storage gerado-em.txt)
gpg --batch --yes --pinentry-mode loopback --passphrase-fd 3 --symmetric --cipher-algo AES256 \
  -o "$SAIDA/backup-$DATA.tar.gz.gpg" "$TMP/backup.tar.gz" 3<<<"$BACKUP_SENHA"
echo "Backup gerado: $SAIDA/backup-$DATA.tar.gz.gpg ($(du -h "$SAIDA/backup-$DATA.tar.gz.gpg" | cut -f1))"
