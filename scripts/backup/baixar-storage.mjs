// Baixa todos os arquivos do Storage para uma pasta (parte do backup). Uso no CI ou local:
//   SUPABASE_URL=... SUPABASE_SECRET_KEY=... node scripts/backup/baixar-storage.mjs <pasta>
// Não imprime nomes de arquivos (podem identificar pessoas): só contagens por bucket.
import { mkdir, writeFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'

import { createClient } from '@supabase/supabase-js'

const [destino] = process.argv.slice(2)
const url = process.env.SUPABASE_URL
const chave = process.env.SUPABASE_SECRET_KEY
if (!destino || !url || !chave) {
  console.error('Uso: SUPABASE_URL=... SUPABASE_SECRET_KEY=... node scripts/backup/baixar-storage.mjs <pasta>')
  process.exit(1)
}
const supabase = createClient(url, chave, { auth: { persistSession: false } })

async function listar(bucket, prefixo = '') {
  const arquivos = []
  for (let offset = 0; ; offset += 1000) {
    const { data, error } = await supabase.storage.from(bucket).list(prefixo, { limit: 1000, offset })
    if (error) throw new Error(`listar ${bucket}: ${error.message}`)
    for (const item of data) {
      const caminho = prefixo ? `${prefixo}/${item.name}` : item.name
      if (item.id === null) arquivos.push(...(await listar(bucket, caminho)))
      else arquivos.push(caminho)
    }
    if (data.length < 1000) break
  }
  return arquivos
}

const { data: buckets, error } = await supabase.storage.listBuckets()
if (error) throw new Error(`listar buckets: ${error.message}`)
const resumo = {}
for (const b of buckets) {
  const arquivos = await listar(b.id)
  for (const caminho of arquivos) {
    const { data, error: e } = await supabase.storage.from(b.id).download(caminho)
    if (e) throw new Error(`baixar ${b.id}: ${e.message}`)
    const alvo = join(destino, b.id, caminho)
    await mkdir(dirname(alvo), { recursive: true })
    await writeFile(alvo, Buffer.from(await data.arrayBuffer()))
  }
  resumo[b.id] = arquivos.length
}
await writeFile(join(destino, 'resumo.json'), JSON.stringify({ buckets: resumo }, null, 2))
console.log('Storage:', JSON.stringify(resumo))
