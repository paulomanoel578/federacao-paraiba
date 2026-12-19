import { useQuery } from '@tanstack/react-query'
import { z } from 'zod'

import { supabase } from '../../lib/supabase'

export type TipoEnvio = 'relatorio_anual' | 'estatistica' | 'oficio' | 'outro'
export type StatusEnvio = 'enviado' | 'recebido' | 'devolvido'

export const ROTULO_TIPO_ENVIO: Record<TipoEnvio, string> = {
  relatorio_anual: 'Relatório anual',
  estatistica: 'Folha de estatística',
  oficio: 'Ofício',
  outro: 'Outro',
}
export const ROTULO_STATUS_ENVIO: Record<StatusEnvio, string> = {
  enviado: 'Aguardando a federação',
  recebido: 'Recebido',
  devolvido: 'Devolvido',
}

const colunas =
  'id, ump_id, tipo, titulo, ano, path, mime, tamanho_bytes, status, observacao, respondido_em, reenvio_de, criado_em, umps (nome)'

/** Envios visíveis (o banco filtra: a UMP vê os seus; admin e mesa veem todos). */
export function useEnvios(umpId?: string) {
  return useQuery({
    queryKey: ['envios', umpId ?? 'todos'],
    queryFn: async () => {
      let q = supabase.from('envios').select(colunas).order('criado_em', { ascending: false })
      if (umpId) q = q.eq('ump_id', umpId)
      const { data, error } = await q
      if (error) throw error
      return data
    },
  })
}
export type Envio = NonNullable<ReturnType<typeof useEnvios>['data']>[number]

export const esquemaEnvio = z.object({
  tipo: z.enum(['relatorio_anual', 'estatistica', 'oficio', 'outro']),
  titulo: z.string().trim().min(3, 'Informe o título.').max(150),
  ano: z.string().regex(/^(\d{4})?$/, 'Ano inválido.'),
})
export type DadosEnvio = z.input<typeof esquemaEnvio>

/** Contagem por status, para o painel da federação. */
export function contarPorStatus(envios: readonly { status: StatusEnvio }[]) {
  const r: Record<StatusEnvio, number> = { enviado: 0, recebido: 0, devolvido: 0 }
  for (const e of envios) r[e.status]++
  return r
}

/** Envios devolvidos que ainda não foram reenviados (a UMP precisa agir). */
export function pendentesDeReenvio<T extends { id: string; status: StatusEnvio; reenvio_de: string | null }>(envios: readonly T[]) {
  const reenviados = new Set(envios.map((e) => e.reenvio_de).filter(Boolean))
  return envios.filter((e) => e.status === 'devolvido' && !reenviados.has(e.id))
}
