import { useQuery } from '@tanstack/react-query'
import { z } from 'zod'

import { reaisParaCentavos } from '../../lib/moeda'
import { supabase } from '../../lib/supabase'

export type StatusRepasse = 'pendente' | 'registrado' | 'confirmado'

export const ROTULO_REPASSE: Record<StatusRepasse, string> = {
  pendente: 'Pendente',
  registrado: 'Registrado pela UMP',
  confirmado: 'Confirmado',
}

export function usePerCapita(ano: number) {
  return useQuery({
    queryKey: ['per-capita', ano],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('per_capita')
        .select('id, ano, valor_centavos, data_corte, prazo, conta_cooperadores, congelado_em')
        .eq('ano', ano)
        .maybeSingle()
      if (error) throw error
      return data
    },
  })
}
export type PerCapita = NonNullable<ReturnType<typeof usePerCapita>['data']>

/** Repasses do ano. O banco devolve todos para a federação e só o da própria UMP para a UMP. */
export function useRepasses(ano: number, umpId?: string) {
  return useQuery({
    queryKey: ['repasses', ano, umpId ?? 'todas'],
    queryFn: async () => {
      let q = supabase
        .from('repasses')
        .select('id, ump_id, ano, qtd_ativos, valor_devido_centavos, status, lancamento_id, registrado_em, confirmado_em, umps (nome)')
        .eq('ano', ano)
      if (umpId) q = q.eq('ump_id', umpId)
      const { data, error } = await q
      if (error) throw error
      return [...data].sort((a, b) => (a.umps?.nome ?? '').localeCompare(b.umps?.nome ?? '', 'pt-BR'))
    },
  })
}
export type Repasse = NonNullable<ReturnType<typeof useRepasses>['data']>[number]

export const esquemaPerCapita = z
  .object({
    valor: z.string().trim().min(1, 'Informe o valor.'),
    dataCorte: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Informe a data de corte.'),
    prazo: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Informe o prazo.'),
    contaCooperadores: z.boolean(),
  })
  .refine(
    (d) => {
      const c = reaisParaCentavos(d.valor)
      return c !== null && c > 0
    },
    { path: ['valor'], message: 'Valor inválido (ex.: 15,00).' },
  )
  .refine((d) => d.prazo >= d.dataCorte, { path: ['prazo'], message: 'O prazo não pode ser antes da data de corte.' })
  .transform((d) => ({ ...d, valorCentavos: reaisParaCentavos(d.valor)! }))

export type DadosPerCapita = z.input<typeof esquemaPerCapita>
export type PerCapitaValidado = z.output<typeof esquemaPerCapita>

// ---------------------------------------------------------------------------
// Regras puras (testadas em percapita.test.ts)
// ---------------------------------------------------------------------------
/** Valor devido em centavos: quantidade x valor por sócio (inteiros). */
export function valorDevido(qtd: number, valorCentavos: number): number {
  if (!Number.isSafeInteger(qtd) || !Number.isSafeInteger(valorCentavos) || qtd < 0) {
    throw new RangeError('Quantidade e valor precisam ser inteiros')
  }
  return qtd * valorCentavos
}

/** Dias de hoje até o prazo (datas puras "aaaa-mm-dd"); negativo se já passou. */
export function diasAtePrazo(prazoISO: string, hojeISO: string): number {
  const dia = (iso: string) => Date.UTC(Number(iso.slice(0, 4)), Number(iso.slice(5, 7)) - 1, Number(iso.slice(8, 10)))
  return Math.round((dia(prazoISO) - dia(hojeISO)) / 86_400_000)
}

/** O congelamento só é feito a partir da data de corte, uma vez. */
export function podeCongelar(pc: { data_corte: string; congelado_em: string | null }, hojeISO: string): boolean {
  return pc.congelado_em === null && hojeISO >= pc.data_corte
}

export function resumoRepasses(repasses: readonly { status: StatusRepasse; valor_devido_centavos: number; qtd_ativos: number }[]) {
  const r = { socios: 0, devido: 0, confirmado: 0, aguardando: 0, pendente: 0 }
  for (const x of repasses) {
    r.socios += x.qtd_ativos
    r.devido += x.valor_devido_centavos
    if (x.status === 'confirmado') r.confirmado += x.valor_devido_centavos
    else if (x.status === 'registrado') r.aguardando += x.valor_devido_centavos
    else r.pendente += x.valor_devido_centavos
  }
  return r
}
