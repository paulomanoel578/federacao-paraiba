import { useQuery } from '@tanstack/react-query'
import { z } from 'zod'

import { supabase } from '../../lib/supabase'
import { municipioPorCodigo } from '../mapa/municipios'

export type RedesSociais = { instagram?: string; site?: string }

export function useUmps() {
  return useQuery({
    queryKey: ['umps'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('umps')
        .select('id, nome, igreja, cidade, codigo_ibge, data_organizacao, status, logo_path, redes_sociais')
        .order('nome')
      if (error) throw error
      return data.map((u) => ({ ...u, redes_sociais: (u.redes_sociais ?? {}) as RedesSociais }))
    },
  })
}

export type Ump = NonNullable<ReturnType<typeof useUmps>['data']>[number]

const instagram = /^[A-Za-z0-9._]{1,30}$/

export const esquemaUmp = z.object({
  nome: z.string().trim().min(2, 'Informe o nome.').max(120),
  igreja: z.string().trim().max(200),
  codigoIbge: z.string().refine((c) => !!municipioPorCodigo(c), 'Escolha a cidade.'),
  dataOrganizacao: z.string(),
  instagram: z
    .string()
    .trim()
    .transform((s) => s.replace(/^@/, ''))
    .refine((s) => s === '' || instagram.test(s), 'Usuário do Instagram inválido.'),
  site: z
    .string()
    .trim()
    .refine((s) => s === '' || /^https:\/\/[^\s]+\.[^\s]+$/.test(s), 'Use um endereço começando com https://'),
})

export type DadosUmp = z.input<typeof esquemaUmp>

/** Converte o formulário validado na linha da tabela `umps`. */
export function paraLinhaUmp(d: z.output<typeof esquemaUmp>) {
  const municipio = municipioPorCodigo(d.codigoIbge)!
  const redes: RedesSociais = {}
  if (d.instagram) redes.instagram = d.instagram
  if (d.site) redes.site = d.site
  return {
    nome: d.nome,
    igreja: d.igreja,
    cidade: municipio.nome,
    codigo_ibge: municipio.codigo,
    data_organizacao: d.dataOrganizacao || null,
    redes_sociais: redes,
  }
}
