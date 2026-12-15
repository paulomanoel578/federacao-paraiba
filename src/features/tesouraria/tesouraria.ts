import { useQuery } from '@tanstack/react-query'
import { z } from 'zod'

import { hojeISO } from '../../lib/datas'
import { reaisParaCentavos } from '../../lib/moeda'
import { supabase } from '../../lib/supabase'

export type TipoLancamento = 'entrada' | 'saida'
export type FormaPagamento = 'dinheiro' | 'pix' | 'transferencia' | 'cartao' | 'outro'

export const ROTULO_TIPO: Record<TipoLancamento, string> = { entrada: 'Entrada', saida: 'Saída' }
export const ROTULO_FORMA: Record<FormaPagamento, string> = {
  dinheiro: 'Dinheiro',
  pix: 'Pix',
  transferencia: 'Transferência',
  cartao: 'Cartão',
  outro: 'Outro',
}
export const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro']

// ---------------------------------------------------------------------------
// Consultas
// ---------------------------------------------------------------------------
export function useExercicios(umpId: string | null) {
  return useQuery({
    queryKey: ['exercicios', umpId],
    enabled: !!umpId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('exercicios')
        .select('id, ump_id, ano, saldo_inicial_centavos, ultimo_numero, fechado_em, reaberto_em, reaberto_motivo')
        .eq('ump_id', umpId!)
        .order('ano', { ascending: false })
      if (error) throw error
      return data
    },
  })
}
export type Exercicio = NonNullable<ReturnType<typeof useExercicios>['data']>[number]

export function useCategorias(umpId: string | null) {
  return useQuery({
    queryKey: ['categorias', umpId],
    enabled: !!umpId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('categorias')
        .select('id, ump_id, nome, tipo, ativa')
        .or(`ump_id.is.null,ump_id.eq.${umpId}`)
        .order('nome')
      if (error) throw error
      return data
    },
  })
}
export type Categoria = NonNullable<ReturnType<typeof useCategorias>['data']>[number]

const colunasLancamento =
  'id, ump_id, ano, numero, codigo, tipo, categoria_id, descricao, valor_centavos, data, forma_pagamento, socio_id, estorno_de, criado_em, comprovantes (id, ordem, path, mime, tamanho_bytes)'

export function useLancamentos(umpId: string | null, ano: number | null) {
  return useQuery({
    queryKey: ['lancamentos', umpId, ano],
    enabled: !!umpId && !!ano,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('lancamentos')
        .select(colunasLancamento)
        .eq('ump_id', umpId!)
        .eq('ano', ano!)
        .order('numero')
      if (error) throw error
      return data
    },
  })
}
export type Lancamento = NonNullable<ReturnType<typeof useLancamentos>['data']>[number]

// ---------------------------------------------------------------------------
// Formulário
// ---------------------------------------------------------------------------
const iso = /^\d{4}-\d{2}-\d{2}$/

export const esquemaLancamento = z
  .object({
    tipo: z.enum(['entrada', 'saida']),
    data: z.string().regex(iso, 'Informe a data.'),
    categoriaId: z.string().uuid('Escolha a categoria.'),
    descricao: z.string().trim().min(2, 'Descreva o lançamento.').max(200),
    valor: z.string().trim().min(1, 'Informe o valor.'),
    formaPagamento: z.enum(['dinheiro', 'pix', 'transferencia', 'cartao', 'outro']),
    socioId: z.string(),
  })
  .refine((d) => d.data <= hojeISO(), { path: ['data'], message: 'Data no futuro.' })
  .refine(
    (d) => {
      const c = reaisParaCentavos(d.valor)
      return c !== null && c > 0
    },
    { path: ['valor'], message: 'Valor inválido (ex.: 25,00).' },
  )
  .transform((d) => ({ ...d, valorCentavos: reaisParaCentavos(d.valor)!, socioId: d.socioId || null }))

export type DadosLancamento = z.input<typeof esquemaLancamento>
export type LancamentoValidado = z.output<typeof esquemaLancamento>

// ---------------------------------------------------------------------------
// Regras puras (testadas em tesouraria.test.ts)
// ---------------------------------------------------------------------------
type Movimento = { tipo: TipoLancamento; valor_centavos: number; data: string; categoria_id: string }

/** Valor com sinal: entrada soma, saída subtrai. Estornos entram pelo próprio tipo. */
export const comSinal = (l: Pick<Movimento, 'tipo' | 'valor_centavos'>) =>
  l.tipo === 'entrada' ? l.valor_centavos : -l.valor_centavos

export function totais(saldoInicial: number, lancamentos: readonly Movimento[]) {
  let entradas = 0
  let saidas = 0
  for (const l of lancamentos) {
    if (l.tipo === 'entrada') entradas += l.valor_centavos
    else saidas += l.valor_centavos
  }
  return { saldoInicial, entradas, saidas, saldo: saldoInicial + entradas - saidas }
}

/** Doze meses, com entradas, saídas e o saldo acumulado no fim de cada mês. */
export function resumoMensal(saldoInicial: number, lancamentos: readonly Movimento[]) {
  const meses = Array.from({ length: 12 }, (_, i) => ({ mes: i + 1, entradas: 0, saidas: 0, saldo: 0 }))
  for (const l of lancamentos) {
    const m = meses[Number(l.data.slice(5, 7)) - 1]
    if (l.tipo === 'entrada') m.entradas += l.valor_centavos
    else m.saidas += l.valor_centavos
  }
  let saldo = saldoInicial
  for (const m of meses) {
    saldo += m.entradas - m.saidas
    m.saldo = saldo
  }
  return meses
}

/**
 * Total líquido por categoria, no sentido da categoria: o estorno de uma saída (que é uma entrada
 * na mesma categoria de saída) reduz o total daquela categoria.
 */
export function resumoPorCategoria(
  lancamentos: readonly Movimento[],
  categorias: readonly { id: string; nome: string; tipo: TipoLancamento }[],
) {
  const porId = new Map(categorias.map((c) => [c.id, { ...c, total: 0 }]))
  for (const l of lancamentos) {
    const c = porId.get(l.categoria_id)
    if (!c) continue
    c.total += l.tipo === c.tipo ? l.valor_centavos : -l.valor_centavos
  }
  return [...porId.values()]
    .filter((c) => c.total !== 0)
    .sort((a, b) => (a.tipo === b.tipo ? b.total - a.total : a.tipo === 'entrada' ? -1 : 1))
}

/** Nome do arquivo do comprovante: 601.pdf, 601-2.jpg … */
export function nomeComprovante(codigo: string, ordem: number, ext: string) {
  return `${codigo}${ordem > 1 ? `-${ordem}` : ''}.${ext}`
}

export function caminhoComprovante(umpId: string, ano: number, codigo: string, ordem: number, ext: string) {
  return `${umpId}/${ano}/${nomeComprovante(codigo, ordem, ext)}`
}

/** Mensagem amigável para os erros das RPCs. */
export function mensagemErro(e: { code?: string; message: string }) {
  if (e.code === '42501') return 'Você não tem permissão para esta ação.'
  if (e.code === '23505') return 'Já existe um registro igual.'
  return e.message
}
