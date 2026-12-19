import { useQuery } from '@tanstack/react-query'
import { z } from 'zod'

import { reaisParaCentavos } from '../../lib/moeda'
import { supabase } from '../../lib/supabase'

export type Modalidade = 'mensal' | 'anual'
export type StatusCobranca = 'pendente' | 'paga' | 'isenta'
export type Situacao = 'em_dia' | 'pendente' | 'isento' | 'sem_cobranca'

export const ROTULO_MODALIDADE: Record<Modalidade, string> = { mensal: 'Mensalidade', anual: 'Anuidade' }
export const ROTULO_STATUS: Record<StatusCobranca, string> = { pendente: 'Pendente', paga: 'Paga', isenta: 'Isenta' }
export const ROTULO_SITUACAO: Record<Situacao, string> = {
  em_dia: 'Em dia',
  pendente: 'Pendente',
  isento: 'Isento',
  sem_cobranca: 'Sem cobrança',
}

// ---------------------------------------------------------------------------
// Consultas
// ---------------------------------------------------------------------------
export function useConfigContribuicao(umpId: string | null) {
  return useQuery({
    queryKey: ['config-contribuicao', umpId],
    enabled: !!umpId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('config_contribuicao')
        .select('id, modalidade, valor_centavos, inclui_cooperadores, vigente_desde')
        .eq('ump_id', umpId!)
        .order('vigente_desde', { ascending: false })
      if (error) throw error
      return data
    },
  })
}
export type ConfigContribuicao = NonNullable<ReturnType<typeof useConfigContribuicao>['data']>[number]

const colunasCobranca =
  'id, ump_id, socio_id, competencia, modalidade, valor_centavos, status, lancamento_id, isencao_motivo, socios (nome)'

export function useCobrancas(umpId: string | null, ano: number) {
  return useQuery({
    queryKey: ['cobrancas', umpId, ano],
    enabled: !!umpId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('cobrancas')
        .select(colunasCobranca)
        .eq('ump_id', umpId!)
        .gte('competencia', `${ano}-01-01`)
        .lte('competencia', `${ano}-12-01`)
        .order('competencia')
      if (error) throw error
      return data
    },
  })
}
export type Cobranca = NonNullable<ReturnType<typeof useCobrancas>['data']>[number]

/** Para o sócio: as próprias cobranças (o banco só devolve as do cadastro ligado à conta). */
export function useMinhasCobrancas(perfilId: string | null) {
  return useQuery({
    queryKey: ['minhas-cobrancas', perfilId],
    enabled: !!perfilId,
    queryFn: async () => {
      const socios = await supabase.from('socios').select('id, ump_id, nome').eq('perfil_id', perfilId!)
      if (socios.error) throw socios.error
      if (socios.data.length === 0) return { socios: [], cobrancas: [] }
      const { data, error } = await supabase
        .from('cobrancas')
        .select('id, socio_id, competencia, modalidade, valor_centavos, status')
        .in('socio_id', socios.data.map((s) => s.id))
        .order('competencia', { ascending: false })
      if (error) throw error
      return { socios: socios.data, cobrancas: data }
    },
  })
}

// ---------------------------------------------------------------------------
// Formulário da configuração
// ---------------------------------------------------------------------------
export const esquemaConfig = z
  .object({
    modalidade: z.enum(['mensal', 'anual']),
    valor: z.string().trim().min(1, 'Informe o valor.'),
    incluiCooperadores: z.boolean(),
    vigenteDesde: z.string().regex(/^\d{4}-\d{2}$/, 'Informe o mês.'),
  })
  .refine(
    (d) => {
      const c = reaisParaCentavos(d.valor)
      return c !== null && c > 0
    },
    { path: ['valor'], message: 'Valor inválido (ex.: 10,00).' },
  )
  .refine((d) => d.modalidade === 'mensal' || d.vigenteDesde.endsWith('-01'), {
    path: ['vigenteDesde'],
    message: 'Anuidade vale a partir de janeiro.',
  })
  .transform((d) => ({ ...d, valorCentavos: reaisParaCentavos(d.valor)!, vigenteDesdeISO: `${d.vigenteDesde}-01` }))

export type DadosConfig = z.input<typeof esquemaConfig>
export type ConfigValidada = z.output<typeof esquemaConfig>

// ---------------------------------------------------------------------------
// Regras puras (testadas em contribuicoes.test.ts)
// ---------------------------------------------------------------------------
/** Configuração vigente numa competência ("aaaa-mm-01"): a mais recente com vigente_desde <= competência. */
export function configVigente<T extends { vigente_desde: string }>(configs: readonly T[], competencia: string): T | null {
  return (
    [...configs].sort((a, b) => b.vigente_desde.localeCompare(a.vigente_desde)).find((c) => c.vigente_desde <= competencia) ??
    null
  )
}

/**
 * Competências do ano que já podem ser cobradas (até o mês de hoje), segundo a configuração vigente em cada mês.
 * Mensal: um por mês. Anual: só janeiro.
 */
export function competenciasDoAno(
  ano: number,
  configs: readonly { modalidade: Modalidade; vigente_desde: string }[],
  hojeISO: string,
): string[] {
  const lista: string[] = []
  for (let m = 1; m <= 12; m++) {
    const comp = `${ano}-${String(m).padStart(2, '0')}-01`
    if (comp > hojeISO) break
    const cfg = configVigente(configs, comp)
    if (!cfg) continue
    if (cfg.modalidade === 'anual' && m !== 1) continue
    lista.push(comp)
  }
  return lista
}

/** "2026-12-01" -> "12/2026" (mensal) ou "2026" (anual). */
export function rotuloCompetencia(competencia: string, modalidade: Modalidade): string {
  const [a, m] = competencia.split('-')
  return modalidade === 'anual' ? a : `${m}/${a}`
}

/** Situação do sócio: pendente se houver alguma pendência; isento se todas isentas; em dia se o resto estiver pago. */
export function situacaoSocio(cobrancas: readonly { status: StatusCobranca }[]): Situacao {
  if (cobrancas.length === 0) return 'sem_cobranca'
  if (cobrancas.some((c) => c.status === 'pendente')) return 'pendente'
  if (cobrancas.every((c) => c.status === 'isenta')) return 'isento'
  return 'em_dia'
}

/** Totais em centavos. Isento não entra no devido. */
export function resumoCobrancas(cobrancas: readonly { status: StatusCobranca; valor_centavos: number }[]) {
  const r = { devido: 0, pago: 0, pendente: 0, isento: 0 }
  for (const c of cobrancas) {
    if (c.status === 'isenta') r.isento += c.valor_centavos
    else {
      r.devido += c.valor_centavos
      if (c.status === 'paga') r.pago += c.valor_centavos
      else r.pendente += c.valor_centavos
    }
  }
  return r
}

/** Situação de cada sócio no conjunto de cobranças, com o valor em aberto. Ordenado por nome. */
export function situacaoPorSocio(
  cobrancas: readonly { socio_id: string; status: StatusCobranca; valor_centavos: number; socios: { nome: string } | null }[],
) {
  const porSocio = new Map<string, { socioId: string; nome: string; itens: { status: StatusCobranca; valor_centavos: number }[] }>()
  for (const c of cobrancas) {
    const s = porSocio.get(c.socio_id) ?? { socioId: c.socio_id, nome: c.socios?.nome ?? '', itens: [] }
    s.itens.push(c)
    porSocio.set(c.socio_id, s)
  }
  return [...porSocio.values()]
    .map((s) => ({ socioId: s.socioId, nome: s.nome, situacao: situacaoSocio(s.itens), emAberto: resumoCobrancas(s.itens).pendente }))
    .sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'))
}
