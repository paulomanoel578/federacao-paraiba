import { useQuery } from '@tanstack/react-query'
import { z } from 'zod'

import { FUSO } from '../../lib/datas'
import { supabase } from '../../lib/supabase'

export type Visibilidade = 'publica' | 'interna'
export const ROTULO_VISIBILIDADE: Record<Visibilidade, string> = { publica: 'Pública', interna: 'Interna' }

/** Fortaleza não tem horário de verão: UTC−3 o ano todo. */
const DESLOCAMENTO = '-03:00'

const colunas =
  'id, ump_id, titulo, descricao, inicio, fim, local, responsavel, visibilidade, imagem_path, cancelada, criado_em, umps (nome)'

/** Programações visíveis ao usuário (o banco filtra) com início no intervalo [de, ate). */
export function useProgramacoes(deISO: string, ateISO: string, somentePublicas = false) {
  return useQuery({
    queryKey: ['programacoes', deISO, ateISO, somentePublicas],
    queryFn: async () => {
      let q = supabase
        .from('programacoes')
        .select(colunas)
        .gte('inicio', instante(deISO, '00:00'))
        .lt('inicio', instante(ateISO, '00:00'))
        .order('inicio')
      if (somentePublicas) q = q.eq('visibilidade', 'publica')
      const { data, error } = await q
      if (error) throw error
      return data
    },
  })
}
export type Programacao = NonNullable<ReturnType<typeof useProgramacoes>['data']>[number]

/** Link assinado de curta duração para a imagem (o banco só assina se a pessoa pode ver a programação). */
export function useImagemProgramacao(path: string | null) {
  return useQuery({
    queryKey: ['imagem-programacao', path],
    enabled: !!path,
    staleTime: 50 * 60 * 1000,
    queryFn: async () => {
      const { data, error } = await supabase.storage.from('programacoes').createSignedUrl(path!, 3600)
      if (error) throw error
      return data.signedUrl
    },
  })
}

export function caminhoImagem(umpId: string | null, programacaoId: string) {
  return `${umpId ?? 'federacao'}/${programacaoId}.webp`
}

// ---------------------------------------------------------------------------
// Datas (testadas em programacoes.test.ts)
// ---------------------------------------------------------------------------
/** "2026-12-20" + "19:30" -> "2026-12-20T19:30:00-03:00" (horário de Fortaleza). */
export function instante(dataISO: string, hora: string): string {
  return `${dataISO}T${hora}:00${DESLOCAMENTO}`
}

const fmtPartes = new Intl.DateTimeFormat('en-CA', {
  timeZone: FUSO,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
})

/** Instante -> { data: "aaaa-mm-dd", hora: "hh:mm" } no fuso de Fortaleza. */
export function partes(inst: string | Date): { data: string; hora: string } {
  const p = Object.fromEntries(fmtPartes.formatToParts(new Date(inst)).map((x) => [x.type, x.value]))
  return { data: `${p.year}-${p.month}-${p.day}`, hora: `${p.hour}:${p.minute}` }
}

/** Primeiro dia do mês e primeiro dia do mês seguinte ("aaaa-mm-01"). */
export function limitesDoMes(ano: number, mes: number) {
  const prox = mes === 12 ? { a: ano + 1, m: 1 } : { a: ano, m: mes + 1 }
  return {
    de: `${ano}-${String(mes).padStart(2, '0')}-01`,
    ate: `${prox.a}-${String(prox.m).padStart(2, '0')}-01`,
  }
}

/** Semanas do mês (domingo a sábado); dias de fora do mês são null. */
export function gradeDoMes(ano: number, mes: number): (string | null)[][] {
  const primeiro = new Date(Date.UTC(ano, mes - 1, 1)).getUTCDay()
  const dias = new Date(Date.UTC(ano, mes, 0)).getUTCDate()
  const celulas: (string | null)[] = Array.from({ length: primeiro }, () => null)
  for (let d = 1; d <= dias; d++) celulas.push(`${ano}-${String(mes).padStart(2, '0')}-${String(d).padStart(2, '0')}`)
  while (celulas.length % 7) celulas.push(null)
  return Array.from({ length: celulas.length / 7 }, (_, i) => celulas.slice(i * 7, i * 7 + 7))
}

/** Agrupa por dia de início (Fortaleza). */
export function porDia<T extends { inicio: string }>(lista: readonly T[]): Map<string, T[]> {
  const m = new Map<string, T[]>()
  for (const p of lista) {
    const d = partes(p.inicio).data
    m.set(d, [...(m.get(d) ?? []), p])
  }
  return m
}

/** "sáb., 20/12/2026 · 19:30–21:00" */
export function descreverHorario(inicio: string, fim: string | null): string {
  const i = partes(inicio)
  const semana = new Intl.DateTimeFormat('pt-BR', { timeZone: FUSO, weekday: 'short' }).format(new Date(inicio))
  const data = `${i.data.slice(8)}/${i.data.slice(5, 7)}/${i.data.slice(0, 4)}`
  if (!fim) return `${semana}, ${data} · ${i.hora}`
  const f = partes(fim)
  if (f.data === i.data) return `${semana}, ${data} · ${i.hora}–${f.hora}`
  return `${semana}, ${data} · ${i.hora} até ${f.data.slice(8)}/${f.data.slice(5, 7)} ${f.hora}`
}

// ---------------------------------------------------------------------------
// Formulário
// ---------------------------------------------------------------------------
const dataISO = /^\d{4}-\d{2}-\d{2}$/
const hora = /^\d{2}:\d{2}$/

export const esquemaProgramacao = z
  .object({
    escopo: z.string().min(1, 'Escolha de quem é a programação.'),
    titulo: z.string().trim().min(3, 'Informe o título.').max(120),
    data: z.string().regex(dataISO, 'Informe a data.'),
    hora: z.string().regex(hora, 'Informe a hora.'),
    dataFim: z.string(),
    horaFim: z.string(),
    local: z.string().trim().max(200),
    responsavel: z.string().trim().max(120),
    descricao: z.string().trim().max(2000),
    visibilidade: z.enum(['publica', 'interna']),
  })
  // Término opcional: só a hora (mesmo dia) ou data e hora. Data sem hora não serve.
  .refine((d) => (d.dataFim === '' || d.horaFim !== '') && (d.horaFim === '' || hora.test(d.horaFim)), {
    path: ['horaFim'],
    message: 'Informe a hora de término.',
  })
  .transform((d) => {
    const fimData = d.horaFim ? d.dataFim || d.data : ''
    return {
      ...d,
      umpId: d.escopo === 'federacao' ? null : d.escopo,
      inicio: instante(d.data, d.hora),
      fim: fimData ? instante(fimData, d.horaFim) : null,
    }
  })
  .refine((d) => !d.fim || new Date(d.fim) >= new Date(d.inicio), {
    path: ['horaFim'],
    message: 'O término não pode ser antes do início.',
  })

export type DadosProgramacao = z.input<typeof esquemaProgramacao>
export type ProgramacaoValidada = z.output<typeof esquemaProgramacao>
