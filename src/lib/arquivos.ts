// Tipo real de arquivos enviados (pelos primeiros bytes, sem confiar só na extensão) e download por link assinado.
import { useQuery } from '@tanstack/react-query'

import { supabase } from './supabase'

export type Extensao = 'pdf' | 'jpg' | 'png' | 'docx' | 'xlsx' | 'pptx'

export const MIME: Record<Extensao, string> = {
  pdf: 'application/pdf',
  jpg: 'image/jpeg',
  png: 'image/png',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
}

export const ROTULO_EXTENSAO: Record<Extensao, string> = {
  pdf: 'PDF',
  jpg: 'JPG',
  png: 'PNG',
  docx: 'Word',
  xlsx: 'Excel',
  pptx: 'PowerPoint',
}

/**
 * PDF, JPEG e PNG pelos bytes iniciais. Word, Excel e PowerPoint são ZIP ("PK\x03\x04"): o formato vem da
 * extensão do nome, mas só se os bytes forem mesmo de um ZIP.
 */
export function detectarArquivo(bytes: Uint8Array, nome: string, aceitos: readonly Extensao[]): Extensao | null {
  const comeca = (...b: number[]) => b.every((v, i) => bytes[i] === v)
  let ext: Extensao | null = null
  if (comeca(0x25, 0x50, 0x44, 0x46, 0x2d)) ext = 'pdf'
  else if (comeca(0xff, 0xd8, 0xff)) ext = 'jpg'
  else if (comeca(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a)) ext = 'png'
  else if (comeca(0x50, 0x4b, 0x03, 0x04)) {
    const pelaExtensao = nome.toLowerCase().split('.').pop()
    if (pelaExtensao === 'docx' || pelaExtensao === 'xlsx' || pelaExtensao === 'pptx') ext = pelaExtensao
  }
  return ext && aceitos.includes(ext) ? ext : null
}

export async function lerTipo(arquivo: File, aceitos: readonly Extensao[]): Promise<Extensao | null> {
  return detectarArquivo(new Uint8Array(await arquivo.slice(0, 8).arrayBuffer()), arquivo.name, aceitos)
}

/** 2048 -> "2 KB"; 1572864 -> "1,5 MB" */
export function formatarTamanho(bytes: number): string {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`
  return `${(bytes / (1024 * 1024)).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} MB`
}

/** Nome de arquivo legível a partir de um título: "Relatório 2026" -> "relatorio-2026". */
export function nomeArquivo(titulo: string): string {
  return (
    titulo
      .normalize('NFD')
      .replace(/[̀-ͯ]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 60) || 'arquivo'
  )
}

/** Baixa pelo link assinado de curta duração (o banco só assina para quem pode ver). */
export async function baixarArquivo(bucket: string, path: string, nome: string) {
  const ext = path.split('.').pop()
  const { data, error } = await supabase.storage.from(bucket).createSignedUrl(path, 60, { download: `${nome}.${ext}` })
  if (error) throw new Error('Não foi possível baixar o arquivo.')
  window.location.assign(data.signedUrl)
}

/** Links assinados (1 h) para abrir arquivos privados; o banco só assina o que a pessoa pode ver. */
export function useLinksAssinados(bucket: string, paths: readonly string[]) {
  const chave = [...paths].sort()
  return useQuery({
    queryKey: ['links', bucket, chave],
    enabled: chave.length > 0,
    staleTime: 30 * 60 * 1000,
    queryFn: async () => {
      const { data, error } = await supabase.storage.from(bucket).createSignedUrls(chave, 3600)
      if (error) throw error
      const m = new Map<string, string>()
      for (const l of data) if (l.path && l.signedUrl && !l.error) m.set(l.path, l.signedUrl)
      return m
    },
  })
}
