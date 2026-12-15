// Comprovantes: confere o tipo real do arquivo (pelos primeiros bytes), comprime imagens no navegador
// e envia ao bucket privado com o nome do código do lançamento (601.pdf, 601-2.jpg …).

import { comprimirImagem } from '../../lib/imagem'
import { supabase } from '../../lib/supabase'
import { caminhoComprovante, nomeComprovante } from './tesouraria'

export const LIMITE_COMPROVANTE = 5 * 1024 * 1024
export type TipoComprovante = 'pdf' | 'jpg' | 'png'

const MIME: Record<TipoComprovante, string> = { pdf: 'application/pdf', jpg: 'image/jpeg', png: 'image/png' }

/** Identifica PDF, JPEG ou PNG pelos bytes iniciais (não confia na extensão). */
export function detectarTipo(bytes: Uint8Array): TipoComprovante | null {
  const comeca = (...b: number[]) => b.every((v, i) => bytes[i] === v)
  if (comeca(0x25, 0x50, 0x44, 0x46, 0x2d)) return 'pdf' // %PDF-
  if (comeca(0xff, 0xd8, 0xff)) return 'jpg'
  if (comeca(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a)) return 'png'
  return null
}

export type ComprovantePronto = { blob: Blob; ext: TipoComprovante; mime: string }

/** PDF segue como está (até 5 MB); imagem vira JPEG com o lado maior em 1600 px. */
export async function prepararComprovante(arquivo: File): Promise<ComprovantePronto> {
  const tipo = detectarTipo(new Uint8Array(await arquivo.slice(0, 8).arrayBuffer()))
  if (!tipo) throw new Error('Use um arquivo PDF, JPG ou PNG.')
  if (tipo === 'pdf') {
    if (arquivo.size > LIMITE_COMPROVANTE) throw new Error('PDF maior que 5 MB.')
    return { blob: arquivo, ext: 'pdf', mime: MIME.pdf }
  }
  const blob = await comprimirImagem(arquivo, 1600, 0.82, 'image/jpeg')
  if (blob.size > LIMITE_COMPROVANTE) throw new Error('Imagem maior que 5 MB mesmo após a compressão.')
  return { blob, ext: 'jpg', mime: MIME.jpg }
}

/** Envia e registra o anexo de número `ordem` do lançamento. */
export async function enviarComprovante(
  lanc: { id: string; ump_id: string; ano: number; codigo: string },
  ordem: number,
  arquivo: File,
) {
  const pronto = await prepararComprovante(arquivo)
  const caminho = caminhoComprovante(lanc.ump_id, lanc.ano, lanc.codigo, ordem, pronto.ext)
  const envio = await supabase.storage
    .from('comprovantes')
    .upload(caminho, pronto.blob, { contentType: pronto.mime, upsert: false })
  if (envio.error) throw new Error(`Falha ao enviar o comprovante: ${envio.error.message}`)
  const { error } = await supabase.rpc('registrar_comprovante', { p_lancamento_id: lanc.id, p_path: caminho })
  if (error) throw new Error(`Falha ao registrar o comprovante: ${error.message}`)
}

/** Baixa pelo link assinado de curta duração, já com o nome do código (601.pdf). */
export async function baixarComprovante(c: { path: string }, codigo: string, ordem: number) {
  const ext = c.path.split('.').pop() ?? 'pdf'
  const { data, error } = await supabase.storage
    .from('comprovantes')
    .createSignedUrl(c.path, 60, { download: nomeComprovante(codigo, ordem, ext) })
  if (error) throw new Error(error.message)
  window.location.assign(data.signedUrl)
}
