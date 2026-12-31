import { useQuery } from '@tanstack/react-query'
import { z } from 'zod'

import { supabase } from '../../lib/supabase'

/** Texto "Sobre", e-mail e Instagram da federação (linha única, pública). */
export function useConfigSite() {
  return useQuery({
    queryKey: ['config_site'],
    staleTime: 10 * 60 * 1000,
    queryFn: async () => {
      const { data, error } = await supabase.from('config_site').select('id, sobre, email_contato, instagram').single()
      if (error) throw error
      return data
    },
  })
}

/** Primeiro dia do sexto mês à frente: a agenda do site mostra seis meses. */
export function seisMesesDepois(hoje: string) {
  const total = Number(hoje.slice(0, 4)) * 12 + Number(hoje.slice(5, 7)) - 1 + 6
  return `${Math.floor(total / 12)}-${String((total % 12) + 1).padStart(2, '0')}-01`
}

/** Parágrafos separados por linha em branco. */
export function paragrafos(texto: string): string[] {
  return texto
    .split(/\n\s*\n/)
    .map((p) => p.replace(/\s*\n\s*/g, ' ').trim())
    .filter(Boolean)
}

/**
 * Secretarias de atividades ("Secretário de Missões", "Secretária de Música"). Ficam de fora os cargos da mesa
 * ("1º Secretário", "Secretária Executiva"), que aparecem na diretoria.
 */
export function ehSecretaria(cargo: string) {
  return /secret[áa]ri[oa]s?\s+(de|da|do|das|dos)\s+\S/i.test(cargo.normalize('NFC'))
}

export const esquemaSite = z.object({
  sobre: z.string().trim().min(20, 'Escreva ao menos 20 caracteres.').max(4000),
  emailContato: z.string().trim().refine((s) => s === '' || /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(s), 'E-mail inválido.'),
  instagram: z
    .string()
    .trim()
    .transform((s) => s.replace(/^@/, ''))
    .refine((s) => s === '' || /^[A-Za-z0-9._]{1,30}$/.test(s), 'Usuário do Instagram inválido.'),
})
export type DadosSite = z.input<typeof esquemaSite>
export type SiteValidado = z.output<typeof esquemaSite>
