import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'

import { Cartao } from '../../components/Cartao'
import { supabase } from '../../lib/supabase'
import type { Socio } from './socios'

/**
 * Para o secretário: liga a conta de quem foi alocado como sócio ao cadastro correspondente,
 * para essa pessoa ver a própria situação de contribuição.
 */
export function ContasSocios({ umpId, socios }: { umpId: string; socios: Socio[] }) {
  const queryClient = useQueryClient()
  const contas = useQuery({
    queryKey: ['contas-de-socio', umpId],
    queryFn: async () => {
      const { data, error } = await supabase.rpc('contas_de_socio', { p_ump: umpId })
      if (error) throw error
      return data
    },
  })
  const [erro, setErro] = useState<string | null>(null)
  if (!contas.data || contas.data.length === 0) return null

  async function ligar(perfilId: string, socioId: string, anterior: string | null) {
    setErro(null)
    // "Não ligada" desfaz a ligação (perfil nulo); os tipos gerados não marcam o argumento como anulável.
    const { error } = await supabase.rpc('ligar_socio_conta', {
      p_socio_id: socioId || anterior!,
      p_perfil_id: (socioId ? perfilId : null) as string,
    })
    if (error) return setErro(error.message)
    await queryClient.invalidateQueries({ queryKey: ['contas-de-socio', umpId] })
  }

  const arrolados = socios.filter((s) => s.situacao === 'arrolado')
  return (
    <Cartao>
      <h2 className="text-lg">Contas de sócios</h2>
      <p className="mt-1 text-sm">Ligue cada conta ao cadastro da pessoa para ela ver a própria contribuição no app.</p>
      <ul className="mt-3 divide-y divide-texto/10" aria-label="Contas de sócios">
        {contas.data.map((c) => (
          <li key={c.perfil_id} className="flex flex-wrap items-end justify-between gap-2 py-2">
            <div className="min-w-0">
              <p className="font-semibold">{c.nome || c.email}</p>
              <p className="truncate text-sm">{c.email}</p>
            </div>
            <div>
              <label htmlFor={`conta-${c.perfil_id}`} className="sr-only">Cadastro de {c.nome || c.email}</label>
              <select
                id={`conta-${c.perfil_id}`}
                value={c.socio_id ?? ''}
                onChange={(e) => {
                  if (e.target.value || c.socio_id) void ligar(c.perfil_id, e.target.value, c.socio_id)
                }}
                className="rounded-md border border-texto/30 px-3 py-1.5 text-sm"
              >
                <option value="">Não ligada</option>
                {arrolados.map((s) => (
                  <option key={s.id} value={s.id}>{s.nome}</option>
                ))}
              </select>
            </div>
          </li>
        ))}
      </ul>
      {erro && <p role="alert" className="mt-2 text-sm text-destaque-escuro">{erro}</p>}
    </Cartao>
  )
}
