import { useQuery } from '@tanstack/react-query'
import { z } from 'zod'

import { calcularIdade, hojeISO } from '../../lib/datas'
import { supabase } from '../../lib/supabase'

export type Faixa = { min: number; max: number }

export const FAIXA_PADRAO: Faixa = { min: 19, max: 35 }

export function useConfiguracao() {
  return useQuery({
    queryKey: ['configuracoes'],
    queryFn: async () => {
      const { data, error } = await supabase.from('configuracoes').select('id, faixa_idade_min, faixa_idade_max').single()
      if (error) throw error
      return { id: data.id, faixa: { min: data.faixa_idade_min, max: data.faixa_idade_max } }
    },
  })
}

const colunas = 'id, ump_id, nome, data_nascimento, categoria, situacao, admitido_em, desligado_em, telefone, email, criado_em'

export function useSocios(umpId: string | null) {
  return useQuery({
    queryKey: ['socios', umpId],
    enabled: !!umpId,
    queryFn: async () => {
      const { data, error } = await supabase.from('socios').select(colunas).eq('ump_id', umpId!).order('nome')
      if (error) throw error
      return data
    },
  })
}

export type Socio = NonNullable<ReturnType<typeof useSocios>['data']>[number]

export const ROTULO_CATEGORIA = { ativo: 'Ativo', cooperador: 'Cooperador' } as const
export const ROTULO_SITUACAO = { arrolado: 'Arrolado', desligado: 'Desligado' } as const

const iso = /^\d{4}-\d{2}-\d{2}$/

export const esquemaSocio = z
  .object({
    nome: z.string().trim().min(2, 'Informe o nome.').max(120),
    dataNascimento: z.string().regex(iso, 'Informe a data de nascimento.'),
    categoria: z.enum(['ativo', 'cooperador']),
    situacao: z.enum(['arrolado', 'desligado']),
    admitidoEm: z.string().regex(iso, 'Informe a data de admissão.'),
    desligadoEm: z.string(),
    telefone: z
      .string()
      .trim()
      .refine((s) => s === '' || /^[0-9 ()+-]{8,20}$/.test(s), 'Telefone inválido.'),
    email: z
      .string()
      .trim()
      .refine((s) => s === '' || /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(s), 'E-mail inválido.'),
  })
  .refine((d) => d.dataNascimento <= hojeISO(), { path: ['dataNascimento'], message: 'Data no futuro.' })
  .refine((d) => d.admitidoEm >= d.dataNascimento, { path: ['admitidoEm'], message: 'Admissão antes do nascimento.' })
  .refine((d) => d.situacao === 'arrolado' || iso.test(d.desligadoEm), {
    path: ['desligadoEm'],
    message: 'Informe a data de desligamento.',
  })
  .refine((d) => d.situacao === 'arrolado' || d.desligadoEm >= d.admitidoEm, {
    path: ['desligadoEm'],
    message: 'Desligamento antes da admissão.',
  })

export type DadosSocio = z.input<typeof esquemaSocio>
export type SocioValidado = z.output<typeof esquemaSocio>

export function paraLinhaSocio(d: SocioValidado) {
  return {
    nome: d.nome,
    data_nascimento: d.dataNascimento,
    categoria: d.categoria,
    situacao: d.situacao,
    admitido_em: d.admitidoEm,
    desligado_em: d.situacao === 'desligado' ? d.desligadoEm : null,
    telefone: d.telefone || null,
    email: d.email || null,
  }
}

/** Aviso (não bloqueia) quando a idade está fora da faixa de referência do GTSI. */
export function avisoFaixa(nascimentoISO: string, faixa: Faixa, hoje = hojeISO()): string | null {
  const idade = calcularIdade(nascimentoISO, hoje)
  if (idade < faixa.min) return `Abaixo da faixa de referência (${faixa.min} a ${faixa.max} anos)`
  if (idade > faixa.max) return `Acima da faixa de referência (${faixa.min} a ${faixa.max} anos)`
  return null
}

/** Sócios arrolados que fazem aniversário no mês (1 a 12), em ordem de dia. */
export function aniversariantes<T extends { data_nascimento: string; situacao: string }>(socios: readonly T[], mes: number) {
  const mm = String(mes).padStart(2, '0')
  return socios
    .filter((s) => s.situacao === 'arrolado' && s.data_nascimento.slice(5, 7) === mm)
    .sort((a, b) => a.data_nascimento.slice(8).localeCompare(b.data_nascimento.slice(8)))
}
