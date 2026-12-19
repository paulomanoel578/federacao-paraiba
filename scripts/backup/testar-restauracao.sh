#!/usr/bin/env bash
# Teste de restauração (SÓ no Supabase local; apaga o banco local).
#   BACKUP_SENHA=... bash scripts/backup/testar-restauracao.sh <backup-AAAA-MM-DD.tar.gz.gpg>
# 1. Decifra e extrai. 2. Zera o banco local como um projeto novo (sem migrations). 3. Restaura papéis, estrutura e
# dados (session_replication_role = replica, numa transação). 4. Devolve os arquivos ao Storage. 5. Compara a
# contagem de cada tabela com o backup. Depois: `npm run db:reset` volta o banco local ao normal.
set -euo pipefail
ARQ="${1:?informe o arquivo .tar.gz.gpg}"
: "${BACKUP_SENHA:?defina BACKUP_SENHA}"
C=supabase_db_federacao-paraiba
SUPABASE_URL=http://127.0.0.1:54321
SUPABASE_SECRET_KEY="$(grep '^SUPABASE_SECRET_KEY=' .env.local | cut -d= -f2-)"
export SUPABASE_URL SUPABASE_SECRET_KEY MSYS_NO_PATHCONV=1
RAIZ="$(pwd)"
TMP="$(mktemp -d)"
command -v cygpath >/dev/null && TMP="$(cygpath -m "$TMP")"  # Git Bash no Windows
trap 'rm -rf "$TMP"' EXIT

gpg --batch --quiet --pinentry-mode loopback --passphrase-fd 3 -d -o "$TMP/backup.tar.gz" "$ARQ" 3<<<"$BACKUP_SENHA"
mkdir -p "$TMP/x" && (cd "$TMP" && tar -xzf backup.tar.gz -C x)
echo "Backup gerado em: $(cat "$TMP/x/gerado-em.txt")"
node scripts/backup/contar-copy.mjs "$TMP/x/data.sql" > "$TMP/esperado.json"

# Referência: a segurança (permissões, políticas, RLS, agendamentos) de um banco montado pelas migrations.
npx supabase db reset --no-seed >/dev/null
docker cp scripts/backup/privilegios.sql "$C:/tmp/privilegios.sql" >/dev/null
docker exec $C psql -U postgres -tA -F ' | ' -f /tmp/privilegios.sql > "$TMP/seguranca-migrations.txt"

mkdir -p "$TMP/vazio/supabase/migrations" && cp supabase/config.jsonc "$TMP/vazio/supabase/"
npx supabase db reset --workdir "$TMP/vazio" --no-seed >/dev/null

docker exec $C rm -rf /tmp/rest && docker exec $C mkdir -p /tmp/rest
for f in roles schema data; do docker cp "$TMP/x/$f.sql" "$C:/tmp/rest/$f.sql" >/dev/null; done
docker cp scripts/backup/pre-restauracao.sql "$C:/tmp/rest/pre.sql" >/dev/null
docker exec -e PGOPTIONS='-c client_min_messages=warning' $C psql -U postgres -d postgres --single-transaction -v ON_ERROR_STOP=1 -q \
  -f /tmp/rest/pre.sql -f /tmp/rest/roles.sql -f /tmp/rest/schema.sql \
  -c 'SET session_replication_role = replica' -f /tmp/rest/data.sql >/dev/null
docker cp scripts/backup/pos-restauracao.sql "$C:/tmp/rest/pos.sql" >/dev/null
docker cp "$TMP/x/storage-politicas.sql" "$C:/tmp/rest/storage-politicas.sql" >/dev/null
docker exec -e PGOPTIONS='-c client_min_messages=warning' $C psql -U postgres -d postgres --single-transaction -v ON_ERROR_STOP=1 -q \
  -f /tmp/rest/storage-politicas.sql -f /tmp/rest/pos.sql >/dev/null
docker exec $C rm -rf /tmp/rest
echo "Banco restaurado (com as políticas do Storage e os agendamentos do pg_cron)."

node scripts/backup/restaurar-storage.mjs "$TMP/x/storage"

docker cp scripts/backup/privilegios.sql "$C:/tmp/privilegios.sql" >/dev/null
docker exec $C psql -U postgres -tA -F ' | ' -f /tmp/privilegios.sql > "$TMP/seguranca-restaurada.txt"
if ! diff -u "$TMP/seguranca-migrations.txt" "$TMP/seguranca-restaurada.txt" > "$TMP/seguranca.diff"; then
  echo "SEGURANÇA DIFERENTE da montada pelas migrations:"; head -40 "$TMP/seguranca.diff"; exit 1
fi
echo "Segurança confere com as migrations: $(wc -l < "$TMP/seguranca-restaurada.txt") permissões, políticas e agendamentos."

node --input-type=module - "$TMP/esperado.json" <<'JS'
import { readFileSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
const esperado = JSON.parse(readFileSync(process.argv[2], 'utf8'))
const sql = Object.keys(esperado).map((t) => {
  const [s, n] = t.split('.')
  return `select '${t}', count(*) from "${s}"."${n}"`
}).join(' union all ')
const saida = execFileSync('docker', ['exec', 'supabase_db_federacao-paraiba', 'psql', '-U', 'postgres', '-tA', '-F', '=', '-c', sql], { encoding: 'utf8' })
const obtido = Object.fromEntries(saida.trim().split('\n').map((l) => { const [t, n] = l.split('='); return [t, Number(n)] }))
const diferencas = Object.entries(esperado).filter(([t, n]) => obtido[t] !== n)
const total = Object.values(esperado).reduce((a, b) => a + b, 0)
if (diferencas.length) {
  for (const [t, n] of diferencas) console.log(`DIFERENTE ${t}: backup ${n}, restaurado ${obtido[t]}`)
  process.exit(1)
}
console.log(`Contagens conferem: ${Object.keys(esperado).length} tabelas, ${total} linhas.`)
JS
echo "Em produção, refazer também os segredos do Vault (ver scripts/backup/pos-restauracao.sql)."
