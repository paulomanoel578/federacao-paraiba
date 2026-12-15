import { useQuery } from '@tanstack/react-query'
import { z } from 'zod'

import { hojeISO } from '../../lib/datas'
import { supabase } from '../../lib/supabase'

/** Escopo da diretoria: id da UMP ou 'federacao'. */
export type Escopo = string

export const FEDERACAO = 'federacao'

const colunas = 'id, ump_id, nome, cargo, ordem, instagram, foto_path, gestao_inicio, gestao_fim, publicar, consentimento_em'

export function useDiretoria(escopo: Escopo | null) {
  return useQuery({
    queryKey: ['diretoria', escopo],
    enabled: !!escopo,
    queryFn: async () => {
      let q = supabase.from('diretorias').select(colunas)
      q = escopo === FEDERACAO ? q.is('ump_id', null) : q.eq('ump_id', escopo!)
      const { data, error } = await q.order('ordem').order('cargo')
      if (error) throw error
      return data
    },
  })
}

export type MembroDiretoria = NonNullable<ReturnType<typeof useDiretoria>['data']>[number]

/** Diretoria pública (só quem consentiu), da gestão vigente. */
export function useDiretoriaPublica(escopo: Escopo) {
  return useQuery({
    queryKey: ['diretoria-publica', escopo],
    queryFn: async () => {
      const hoje = hojeISO()
      let q = supabase.from('diretorias').select(colunas).eq('publicar', true).lte('gestao_inicio', hoje)
      q = escopo === FEDERACAO ? q.is('ump_id', null) : q.eq('ump_id', escopo)
      const { data, error } = await q.or(`gestao_fim.is.null,gestao_fim.gte.${hoje}`).order('ordem').order('cargo')
      if (error) throw error
      return data
    },
  })
}

export const esquemaMembro = z
  .object({
    nome: z.string().trim().min(2, 'Informe o nome.').max(120),
    cargo: z.string().trim().min(2, 'Informe o cargo.').max(80),
    ordem: z.coerce.number<string>().int().min(0).max(99),
    gestaoInicio: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Informe o início da gestão.'),
    gestaoFim: z.string(),
    instagram: z
      .string()
      .trim()
      .transform((s) => s.replace(/^@/, ''))
      .refine((s) => s === '' || /^[A-Za-z0-9._]{1,30}$/.test(s), 'Usuário do Instagram inválido.'),
    publicar: z.boolean(),
  })
  .refine((d) => !d.gestaoFim || d.gestaoFim >= d.gestaoInicio, {
    path: ['gestaoFim'],
    message: 'O fim não pode ser antes do início.',
  })

export type DadosMembro = z.input<typeof esquemaMembro>
export type MembroValidado = z.output<typeof esquemaMembro>

export function paraLinhaMembro(escopo: Escopo, d: MembroValidado) {
  return {
    ump_id: escopo === FEDERACAO ? null : escopo,
    nome: d.nome,
    cargo: d.cargo,
    ordem: d.ordem,
    gestao_inicio: d.gestaoInicio,
    gestao_fim: d.gestaoFim || null,
    instagram: d.instagram || null,
    publicar: d.publicar,
  }
}
