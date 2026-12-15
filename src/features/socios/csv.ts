// Leitura e geração de CSV sem biblioteca externa.
// Planilhas brasileiras costumam usar ";" como separador; aceitamos ";" e ",".

import { dataBRparaISO, formatarDataISO, hojeISO } from '../../lib/datas'

export const MAX_LINHAS = 500

export const COLUNAS = ['nome', 'data_nascimento', 'categoria', 'admitido_em', 'telefone', 'email'] as const

export const MODELO_CSV =
  'nome;data_nascimento;categoria;admitido_em;telefone;email\r\n' +
  'Pessoa Exemplo Fictícia;25/03/2002;ativo;01/02/2024;;\r\n'

/** Lê o texto CSV em linhas e células (aspas duplas, separador ";" ou ","). */
export function lerCsv(texto: string): string[][] {
  const t = texto.replace(/^﻿/, '')
  const primeira = t.split(/\r?\n/, 1)[0] ?? ''
  const sep = (primeira.match(/;/g)?.length ?? 0) >= (primeira.match(/,/g)?.length ?? 0) ? ';' : ','
  const linhas: string[][] = []
  let linha: string[] = []
  let celula = ''
  let aspas = false
  for (let i = 0; i < t.length; i++) {
    const c = t[i]
    if (aspas) {
      if (c === '"' && t[i + 1] === '"') {
        celula += '"'
        i++
      } else if (c === '"') aspas = false
      else celula += c
    } else if (c === '"') aspas = true
    else if (c === sep) {
      linha.push(celula)
      celula = ''
    } else if (c === '\n' || c === '\r') {
      if (c === '\r' && t[i + 1] === '\n') i++
      linha.push(celula)
      linhas.push(linha)
      linha = []
      celula = ''
    } else celula += c
  }
  if (celula !== '' || linha.length > 0) {
    linha.push(celula)
    linhas.push(linha)
  }
  return linhas.filter((l) => l.some((c) => c.trim() !== ''))
}

const normalizar = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, '_')

export type LinhaImportada = {
  numero: number
  dados: {
    nome: string
    data_nascimento: string
    categoria: 'ativo' | 'cooperador'
    admitido_em: string
    telefone: string | null
    email: string | null
  } | null
  erros: string[]
}

export type ResultadoImportacao = { erro: string } | { linhas: LinhaImportada[] }

/** Valida o CSV de sócios linha a linha. Nada é gravado aqui. */
export function interpretarImportacao(texto: string, hoje = hojeISO()): ResultadoImportacao {
  const [cabecalho, ...corpo] = lerCsv(texto)
  if (!cabecalho) return { erro: 'Arquivo vazio.' }
  const indice = new Map(cabecalho.map((c, i) => [normalizar(c), i]))
  const faltando = ['nome', 'data_nascimento', 'admitido_em'].filter((c) => !indice.has(c))
  if (faltando.length) return { erro: `Coluna obrigatória ausente: ${faltando.join(', ')}. Use o modelo.` }
  if (corpo.length === 0) return { erro: 'Nenhum sócio no arquivo.' }
  if (corpo.length > MAX_LINHAS) return { erro: `Máximo de ${MAX_LINHAS} sócios por arquivo.` }

  const vistos = new Set<string>()
  const linhas = corpo.map((celulas, i): LinhaImportada => {
    const campo = (c: string) => (indice.has(c) ? (celulas[indice.get(c)!] ?? '').trim() : '')
    const erros: string[] = []
    const nome = campo('nome').replace(/\s+/g, ' ')
    if (nome.length < 2 || nome.length > 120) erros.push('nome inválido')
    const nascimento = dataBRparaISO(campo('data_nascimento'))
    if (!nascimento) erros.push('data de nascimento inválida (use dd/mm/aaaa)')
    else if (nascimento > hoje) erros.push('nascimento no futuro')
    const admitido = dataBRparaISO(campo('admitido_em'))
    if (!admitido) erros.push('data de admissão inválida (use dd/mm/aaaa)')
    else if (nascimento && admitido < nascimento) erros.push('admissão antes do nascimento')
    const cat = normalizar(campo('categoria') || 'ativo')
    if (cat !== 'ativo' && cat !== 'cooperador') erros.push('categoria deve ser ativo ou cooperador')
    const telefone = campo('telefone')
    if (telefone && !/^[0-9 ()+-]{8,20}$/.test(telefone)) erros.push('telefone inválido')
    const email = campo('email').toLowerCase()
    if (email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) erros.push('e-mail inválido')
    const chave = `${nome.toLowerCase()}|${nascimento}`
    if (nascimento && vistos.has(chave)) erros.push('repetido no arquivo')
    vistos.add(chave)

    return {
      numero: i + 2,
      erros,
      dados: erros.length
        ? null
        : {
            nome,
            data_nascimento: nascimento!,
            categoria: cat as 'ativo' | 'cooperador',
            admitido_em: admitido!,
            telefone: telefone || null,
            email: email || null,
          },
    }
  })
  return { linhas }
}

/** Neutraliza fórmulas quando o CSV é aberto em planilha (injeção de CSV). */
function celulaSegura(valor: string): string {
  const v = /^[=+\-@\t\r]/.test(valor) ? `'${valor}` : valor
  return /[;"\r\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v
}

export function gerarCsv(cabecalho: readonly string[], linhas: readonly (readonly string[])[]): string {
  // BOM para o Excel reconhecer UTF-8 (acentos).
  return '﻿' + [cabecalho, ...linhas].map((l) => l.map(celulaSegura).join(';')).join('\r\n') + '\r\n'
}

export function csvDeSocios(
  socios: readonly {
    nome: string
    data_nascimento: string
    categoria: string
    situacao: string
    admitido_em: string
    desligado_em: string | null
    telefone: string | null
    email: string | null
  }[],
) {
  return gerarCsv(
    ['nome', 'data_nascimento', 'categoria', 'situacao', 'admitido_em', 'desligado_em', 'telefone', 'email'],
    socios.map((s) => [
      s.nome,
      formatarDataISO(s.data_nascimento),
      s.categoria,
      s.situacao,
      formatarDataISO(s.admitido_em),
      s.desligado_em ? formatarDataISO(s.desligado_em) : '',
      s.telefone ?? '',
      s.email ?? '',
    ]),
  )
}

export function baixarTexto(nome: string, conteudo: string, tipo = 'text/csv;charset=utf-8') {
  const url = URL.createObjectURL(new Blob([conteudo], { type: tipo }))
  const a = document.createElement('a')
  a.href = url
  a.download = nome
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
