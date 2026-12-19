import { useQuery } from '@tanstack/react-query'
import { z } from 'zod'

import { supabase } from '../../lib/supabase'

const colunas = 'id, titulo, descricao, categoria, tipo, path, url, mime, tamanho_bytes, versao, data_versao, gtsi, publico, criado_em'

/** Documentos visíveis (o banco filtra: sem login, só os públicos). */
export function useDocumentos(somentePublicos = false) {
  return useQuery({
    queryKey: ['documentos', somentePublicos],
    queryFn: async () => {
      let q = supabase.from('documentos').select(colunas).order('categoria').order('titulo')
      if (somentePublicos) q = q.eq('publico', true)
      const { data, error } = await q
      if (error) throw error
      return data
    },
  })
}
export type Documento = NonNullable<ReturnType<typeof useDocumentos>['data']>[number]

/** GTSI vigente (data de versão mais recente; no empate, o publicado por último) e as versões anteriores. */
export function separarGtsi<T extends { gtsi: boolean; data_versao: string | null; criado_em: string }>(docs: readonly T[]) {
  const versoes = docs
    .filter((d) => d.gtsi)
    .sort(
      (a, b) =>
        (b.data_versao ?? '').localeCompare(a.data_versao ?? '') ||
        new Date(b.criado_em).getTime() - new Date(a.criado_em).getTime(),
    )
  return { atual: versoes[0] ?? null, anteriores: versoes.slice(1), demais: docs.filter((d) => !d.gtsi) }
}

/** Agrupa por categoria, em ordem alfabética (pt-BR). */
export function porCategoria<T extends { categoria: string; titulo: string }>(docs: readonly T[]) {
  const m = new Map<string, T[]>()
  for (const d of docs) m.set(d.categoria, [...(m.get(d.categoria) ?? []), d])
  return [...m.entries()]
    .sort(([a], [b]) => a.localeCompare(b, 'pt-BR'))
    .map(([categoria, itens]) => ({ categoria, itens: [...itens].sort((a, b) => a.titulo.localeCompare(b.titulo, 'pt-BR')) }))
}

export const esquemaDocumento = z
  .object({
    tipo: z.enum(['arquivo', 'link']),
    titulo: z.string().trim().min(3, 'Informe o título.').max(150),
    categoria: z.string().trim().min(2, 'Informe a categoria.').max(40),
    descricao: z.string().trim().max(1000),
    url: z.string().trim(),
    versao: z.string().trim().max(40),
    dataVersao: z.string(),
    gtsi: z.boolean(),
    publico: z.boolean(),
  })
  .refine((d) => d.tipo === 'arquivo' || /^https:\/\/\S+$/.test(d.url), { path: ['url'], message: 'Informe um link https://.' })
  .refine((d) => !d.gtsi || (d.tipo === 'arquivo' && /^\d{4}-\d{2}-\d{2}$/.test(d.dataVersao)), {
    path: ['dataVersao'],
    message: 'O GTSI precisa da data da versão.',
  })

export type DadosDocumento = z.input<typeof esquemaDocumento>
export type DocumentoValidado = z.output<typeof esquemaDocumento>
