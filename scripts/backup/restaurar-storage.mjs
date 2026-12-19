// Envia de volta ao Storage os arquivos de um backup (pasta storage/<bucket>/<caminho>), com upsert.
//   SUPABASE_URL=... SUPABASE_SECRET_KEY=... node scripts/backup/restaurar-storage.mjs <pasta storage>
import { readdir, readFile } from 'node:fs/promises'
import { join, relative, sep } from 'node:path'

import { createClient } from '@supabase/supabase-js'

const [origem] = process.argv.slice(2)
const supabase = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SECRET_KEY, { auth: { persistSession: false } })
const TIPOS = { pdf: 'application/pdf', webp: 'image/webp', jpg: 'image/jpeg', png: 'image/png',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation' }

async function arquivos(dir) {
  const r = []
  for (const e of await readdir(dir, { withFileTypes: true })) {
    const p = join(dir, e.name)
    if (e.isDirectory()) r.push(...(await arquivos(p)))
    else r.push(p)
  }
  return r
}

const resumo = {}
for (const bucket of await readdir(origem, { withFileTypes: true })) {
  if (!bucket.isDirectory()) continue
  const base = join(origem, bucket.name)
  for (const arquivo of await arquivos(base)) {
    const caminho = relative(base, arquivo).split(sep).join('/')
    const tipo = TIPOS[caminho.split('.').pop()] ?? 'application/octet-stream'
    const { error } = await supabase.storage.from(bucket.name).upload(caminho, await readFile(arquivo), { upsert: true, contentType: tipo })
    if (error) throw new Error(`enviar para ${bucket.name}: ${error.message}`)
    resumo[bucket.name] = (resumo[bucket.name] ?? 0) + 1
  }
}
console.log('Storage restaurado:', JSON.stringify(resumo))
