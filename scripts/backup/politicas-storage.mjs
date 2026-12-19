// Salva o SQL das políticas do Storage (não entram no dump). Uso: ... node scripts/backup/politicas-storage.mjs <arquivo>
import { writeFile } from 'node:fs/promises'

import { createClient } from '@supabase/supabase-js'

const supabase = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SECRET_KEY, { auth: { persistSession: false } })
const { data, error } = await supabase.rpc('ddl_politicas_storage')
if (error) throw new Error(`ddl_politicas_storage: ${error.message}`)
await writeFile(process.argv[2], `-- Políticas de storage.objects (gerado pelo backup)\n${data}\n`)
console.log(`Políticas do Storage: ${(data.match(/^create policy/gm) ?? []).length}`)
