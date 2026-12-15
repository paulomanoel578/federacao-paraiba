import { supabase } from './supabase'

// Bucket público: somente logos e fotos com consentimento. Nada sensível aqui.
const BUCKET_PUBLICO = 'publico'

export function urlPublica(caminho: string | null | undefined): string | null {
  if (!caminho) return null
  return supabase.storage.from(BUCKET_PUBLICO).getPublicUrl(caminho).data.publicUrl
}

/** Envia para `pasta/<uuid>.webp` (nome novo a cada envio: sem cache velho, sem sobrescrita). */
export async function enviarImagemPublica(pasta: string, imagem: Blob): Promise<string> {
  const caminho = `${pasta}/${crypto.randomUUID()}.webp`
  const { error } = await supabase.storage
    .from(BUCKET_PUBLICO)
    .upload(caminho, imagem, { contentType: 'image/webp', cacheControl: '31536000', upsert: false })
  if (error) throw new Error(`Falha ao enviar a imagem: ${error.message}`)
  return caminho
}

export async function removerImagemPublica(caminho: string | null | undefined): Promise<void> {
  if (!caminho) return
  // Falha ao remover não deve travar a operação principal; o arquivo órfão é inofensivo.
  await supabase.storage.from(BUCKET_PUBLICO).remove([caminho])
}
