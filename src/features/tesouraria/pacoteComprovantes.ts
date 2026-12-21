// Pacote .zip com todos os comprovantes de um período, já renomeados e separados por mês.
// O zip é montado no navegador (fflate): os arquivos vêm do bucket privado pelas mesmas regras de acesso.

import { zipSync, strToU8 } from 'fflate'

import { formatarCentavos } from '../../lib/moeda'
import { supabase } from '../../lib/supabase'
import { MESES, nomeComprovante, type TipoLancamento } from './tesouraria'

export type LancamentoPacote = {
  codigo: string
  data: string // aaaa-mm-dd
  tipo: TipoLancamento
  descricao: string
  valor_centavos: number
  estorno_de: string | null
  comprovantes: readonly { ordem: number; path: string }[]
}

export type ItemPacote = { path: string; destino: string }

/** Tira o que os sistemas de arquivos não aceitam e encurta textos longos. */
export function limparNome(texto: string, max = 60) {
  const limpo = texto
    // eslint-disable-next-line no-control-regex
    .replace(/[\\/:*?"<>|\u0000-\u001f]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
  return limpo.length > max ? `${limpo.slice(0, max - 1).trimEnd()}…` : limpo
}

export const pastaDoMes = (data: string) => {
  const mes = Number(data.slice(5, 7))
  return `${String(mes).padStart(2, '0')}-${MESES[mes - 1]}`
}

const dataArquivo = (data: string) => `${data.slice(8, 10)}-${data.slice(5, 7)}-${data.slice(0, 4)}`
const valorArquivo = (centavos: number) => formatarCentavos(centavos).replace(/\s/g, ' ')
const rotuloTipo = (l: LancamentoPacote) => (l.estorno_de ? 'Estorno' : l.tipo === 'entrada' ? 'Entrada' : 'Saída')

/** "03-março/601-2 - 15-03-2026 - Saída - Lanche do congresso - R$ 25,00.jpg" */
export function destinoNoZip(l: LancamentoPacote, ordem: number, ext: string) {
  const base = nomeComprovante(l.codigo, ordem, ext).replace(/\.[^.]+$/, '')
  const partes = [base, dataArquivo(l.data), rotuloTipo(l), limparNome(l.descricao), valorArquivo(l.valor_centavos)]
  return `${pastaDoMes(l.data)}/${partes.join(' - ')}.${ext}`
}

/** Decide o que entra no zip e quem está sem comprovante (estornos não exigem anexo). */
export function planejarPacote(lancamentos: readonly LancamentoPacote[], mes: number | null) {
  const doPeriodo = lancamentos.filter((l) => !mes || Number(l.data.slice(5, 7)) === mes)
  const itens: ItemPacote[] = []
  for (const l of doPeriodo) {
    for (const c of [...l.comprovantes].sort((a, b) => a.ordem - b.ordem)) {
      const ext = c.path.split('.').pop()?.toLowerCase() ?? 'pdf'
      itens.push({ path: c.path, destino: destinoNoZip(l, c.ordem, ext) })
    }
  }
  const semComprovante = doPeriodo.filter((l) => l.comprovantes.length === 0 && !l.estorno_de)
  return { itens, semComprovante, totalLancamentos: doPeriodo.length }
}

export function textoLeiaMe(p: {
  ump: string
  periodo: string
  geradoEm: string
  incluidos: number
  totalLancamentos: number
  semComprovante: readonly LancamentoPacote[]
  falhas: readonly string[]
}) {
  const linhas = [
    `Comprovantes da tesouraria: ${p.ump}`,
    `Período: ${p.periodo}`,
    `Gerado em: ${p.geradoEm}`,
    '',
    `${p.incluidos} arquivo(s) de ${p.totalLancamentos} lançamento(s).`,
    'Cada arquivo começa pelo código do lançamento (o mesmo do livro caixa).',
    '',
  ]
  if (p.semComprovante.length) {
    linhas.push('LANÇAMENTOS SEM COMPROVANTE:')
    for (const l of p.semComprovante)
      linhas.push(`- ${l.codigo} · ${dataArquivo(l.data).replace(/-/g, '/')} · ${rotuloTipo(l)} · ${l.descricao} · ${valorArquivo(l.valor_centavos)}`)
    linhas.push('')
  } else linhas.push('Todos os lançamentos do período têm comprovante.', '')
  if (p.falhas.length) {
    linhas.push('NÃO FOI POSSÍVEL BAIXAR (tente de novo ou baixe pelo lançamento):')
    for (const f of p.falhas) linhas.push(`- ${f}`)
  }
  return linhas.join('\r\n')
}

/** Baixa os arquivos (4 por vez) e devolve os bytes do zip. `aoAvancar` recebe (feitos, total). */
export async function montarPacote(
  plano: ReturnType<typeof planejarPacote>,
  info: { ump: string; periodo: string; geradoEm: string },
  aoAvancar: (feitos: number, total: number) => void,
) {
  const arquivos: Record<string, Uint8Array> = {}
  const falhas: string[] = []
  let feitos = 0
  let proximo = 0
  aoAvancar(0, plano.itens.length)
  const trabalhar = async () => {
    while (proximo < plano.itens.length) {
      const item = plano.itens[proximo++]
      const { data, error } = await supabase.storage.from('comprovantes').download(item.path)
      if (error || !data) falhas.push(item.destino)
      else arquivos[item.destino] = new Uint8Array(await data.arrayBuffer())
      aoAvancar(++feitos, plano.itens.length)
    }
  }
  await Promise.all(Array.from({ length: 4 }, trabalhar))
  arquivos['LEIA-ME.txt'] = strToU8(
    textoLeiaMe({
      ...info,
      incluidos: plano.itens.length - falhas.length,
      totalLancamentos: plano.totalLancamentos,
      semComprovante: plano.semComprovante,
      falhas,
    }),
  )
  // PDF e JPEG já vêm comprimidos: guardar sem recomprimir é mais rápido no celular.
  return { bytes: zipSync(arquivos, { level: 0 }), falhas: falhas.length }
}
