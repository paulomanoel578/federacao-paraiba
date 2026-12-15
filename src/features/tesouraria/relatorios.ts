// Relatórios da tesouraria: livro caixa (PDF, gerado no navegador com pdf-lib) e CSV.

import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFPage } from 'pdf-lib'

import { formatarDataHora, formatarDataISO } from '../../lib/datas'
import { formatarCentavos } from '../../lib/moeda'
import { gerarCsv } from '../socios/csv'
import { comSinal, MESES, ROTULO_FORMA, ROTULO_TIPO, type FormaPagamento, type TipoLancamento } from './tesouraria'

export type LinhaRelatorio = {
  codigo: string
  data: string
  tipo: TipoLancamento
  descricao: string
  categoria: string
  forma_pagamento: FormaPagamento
  valor_centavos: number
  estornado: boolean
  /** É o estorno de outro lançamento (não exige comprovante próprio). */
  estorno?: boolean
  comprovantes: number
}

/** Linhas do período (mês 1–12, ou null = ano) com o saldo anterior ao período e o saldo após cada linha. */
export function livroCaixa(saldoInicialAno: number, linhas: readonly LinhaRelatorio[], mes: number | null) {
  const doMes = (l: LinhaRelatorio) => mes === null || Number(l.data.slice(5, 7)) === mes
  const antes = (l: LinhaRelatorio) => mes !== null && Number(l.data.slice(5, 7)) < mes
  // Ordem do livro: data do fato, depois o número (a ordem de registro).
  const ordenadas = [...linhas].sort((a, b) => a.data.localeCompare(b.data) || a.codigo.length - b.codigo.length || a.codigo.localeCompare(b.codigo))
  const saldoAnterior = ordenadas.filter(antes).reduce((s, l) => s + comSinal(l), saldoInicialAno)
  let saldo = saldoAnterior
  let entradas = 0
  let saidas = 0
  const periodo = ordenadas.filter(doMes).map((l) => {
    saldo += comSinal(l)
    if (l.tipo === 'entrada') entradas += l.valor_centavos
    else saidas += l.valor_centavos
    return { ...l, saldo }
  })
  return { saldoAnterior, linhas: periodo, entradas, saidas, saldoFinal: saldo }
}

export function csvDeLancamentos(linhas: readonly LinhaRelatorio[]) {
  return gerarCsv(
    ['codigo', 'data', 'tipo', 'categoria', 'descricao', 'forma_pagamento', 'valor', 'estornado', 'comprovantes'],
    linhas.map((l) => [
      l.codigo,
      formatarDataISO(l.data),
      ROTULO_TIPO[l.tipo],
      l.categoria,
      l.descricao,
      ROTULO_FORMA[l.forma_pagamento],
      // Valor com sinal e vírgula decimal, sem símbolo, para somar na planilha.
      (comSinal(l) / 100).toFixed(2).replace('.', ','),
      l.estornado ? 'sim' : 'não',
      String(l.comprovantes),
    ]),
  )
}

/** As fontes padrão do PDF usam WinAnsi: troca o que não cabe nela. */
export function textoPdf(s: string) {
  return s
    .replace(/[‘’]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/[–—−]/g, '-')
    .replace(/[^\x20-\x7E\xA0-\xFF]/g, '?')
}

function cortar(texto: string, fonte: PDFFont, tamanho: number, largura: number) {
  let t = textoPdf(texto)
  if (fonte.widthOfTextAtSize(t, tamanho) <= largura) return t
  while (t.length > 1 && fonte.widthOfTextAtSize(`${t}...`, tamanho) > largura) t = t.slice(0, -1)
  return `${t}...`
}

const A4: [number, number] = [595.28, 841.89]
const MARGEM = 36
const COLUNAS = [
  { titulo: 'Código', largura: 42, alinhar: 'e' },
  { titulo: 'Data', largura: 56, alinhar: 'e' },
  { titulo: 'Descrição', largura: 160, alinhar: 'e' },
  { titulo: 'Categoria', largura: 86, alinhar: 'e' },
  { titulo: 'Entrada', largura: 62, alinhar: 'd' },
  { titulo: 'Saída', largura: 62, alinhar: 'd' },
  { titulo: 'Saldo', largura: 55.28, alinhar: 'd' },
] as const

export async function pdfLivroCaixa(opcoes: {
  ump: string
  ano: number
  mes: number | null
  saldoInicialAno: number
  linhas: readonly LinhaRelatorio[]
  fechado: boolean
}): Promise<Uint8Array> {
  const livro = livroCaixa(opcoes.saldoInicialAno, opcoes.linhas, opcoes.mes)
  const doc = await PDFDocument.create()
  const normal = await doc.embedFont(StandardFonts.Helvetica)
  const negrito = await doc.embedFont(StandardFonts.HelveticaBold)
  const periodo = opcoes.mes ? `${MESES[opcoes.mes - 1]} de ${opcoes.ano}` : `ano de ${opcoes.ano}`
  doc.setTitle(textoPdf(`Livro caixa - ${opcoes.ump} - ${periodo}`))
  doc.setProducer('App da Federação Paraíba de Mocidades')

  const cinza = rgb(0.35, 0.35, 0.35)
  let pagina: PDFPage = doc.addPage(A4)
  let y = A4[1] - MARGEM

  const escrever = (texto: string, x: number, tamanho = 9, fonte = normal, cor = rgb(0, 0, 0)) =>
    pagina.drawText(textoPdf(texto), { x, y, size: tamanho, font: fonte, color: cor })

  const linhaTabela = (celulas: readonly string[], fonte = normal) => {
    let x = MARGEM
    COLUNAS.forEach((c, i) => {
      const t = cortar(celulas[i] ?? '', fonte, 8, c.largura - 4)
      const w = fonte.widthOfTextAtSize(t, 8)
      pagina.drawText(t, { x: c.alinhar === 'd' ? x + c.largura - 2 - w : x + 2, y, size: 8, font: fonte })
      x += c.largura
    })
    y -= 13
  }
  const cabecalhoTabela = () => {
    linhaTabela(COLUNAS.map((c) => c.titulo), negrito)
    pagina.drawLine({ start: { x: MARGEM, y: y + 9 }, end: { x: A4[0] - MARGEM, y: y + 9 }, thickness: 0.5, color: cinza })
  }

  escrever('Livro caixa', MARGEM, 16, negrito)
  y -= 20
  escrever(`${opcoes.ump} · ${periodo}${opcoes.fechado ? ' · exercício fechado' : ''}`, MARGEM, 11)
  y -= 14
  escrever(`Gerado em ${formatarDataHora(new Date())}`, MARGEM, 8, normal, cinza)
  y -= 22
  cabecalhoTabela()
  linhaTabela(['', '', opcoes.mes ? 'Saldo do mês anterior' : 'Saldo inicial do ano', '', '', '', formatarCentavos(livro.saldoAnterior)], negrito)

  for (const l of livro.linhas) {
    if (y < MARGEM + 60) {
      pagina = doc.addPage(A4)
      y = A4[1] - MARGEM
      cabecalhoTabela()
    }
    const valor = formatarCentavos(l.valor_centavos)
    linhaTabela([
      l.codigo,
      formatarDataISO(l.data),
      `${l.descricao}${l.estornado ? ' (estornado)' : ''}${l.comprovantes || l.estorno ? '' : ' [sem comprovante]'}`,
      l.categoria,
      l.tipo === 'entrada' ? valor : '',
      l.tipo === 'saida' ? valor : '',
      formatarCentavos(l.saldo),
    ])
  }

  pagina.drawLine({ start: { x: MARGEM, y: y + 9 }, end: { x: A4[0] - MARGEM, y: y + 9 }, thickness: 0.5, color: cinza })
  linhaTabela(['', '', 'Totais do período', '', formatarCentavos(livro.entradas), formatarCentavos(livro.saidas), formatarCentavos(livro.saldoFinal)], negrito)
  y -= 8
  escrever('Saldo final = saldo anterior + entradas - saídas (estornos incluídos).', MARGEM, 8, normal, cinza)

  const paginas = doc.getPages()
  paginas.forEach((p, i) =>
    p.drawText(`Página ${i + 1} de ${paginas.length}`, { x: A4[0] - MARGEM - 60, y: MARGEM / 2, size: 8, font: normal, color: cinza }),
  )
  return doc.save()
}

export function baixarBytes(nome: string, bytes: Uint8Array, tipo: string) {
  const url = URL.createObjectURL(new Blob([bytes as BlobPart], { type: tipo }))
  const a = document.createElement('a')
  a.href = url
  a.download = nome
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
