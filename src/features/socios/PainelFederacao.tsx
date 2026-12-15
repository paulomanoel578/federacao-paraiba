import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'

import { Cartao } from '../../components/Cartao'
import { supabase } from '../../lib/supabase'
import { FAIXA_PADRAO, useConfiguracao } from './socios'

/** Totais de sócios por UMP, para a federação (sem nomes). */
export function TotaisSocios() {
  const totais = useQuery({
    queryKey: ['totais-socios'],
    queryFn: async () => {
      const { data, error } = await supabase.rpc('totais_socios')
      if (error) throw error
      return data
    },
  })
  const ativas = totais.data?.filter((t) => t.ump_status === 'ativa') ?? []
  const soma = (k: 'ativos' | 'cooperadores') => ativas.reduce((n, t) => n + t[k], 0)

  return (
    <Cartao>
      <h2 className="text-lg">Sócios por UMP</h2>
      {totais.isPending && <p aria-live="polite">Carregando…</p>}
      {totais.isError && <p role="alert">Não foi possível carregar os totais.</p>}
      {totais.data && (
        <table className="mt-3 w-full text-sm">
          <thead>
            <tr className="text-left">
              <th className="py-1">UMP</th>
              <th className="py-1 text-right">Ativos</th>
              <th className="py-1 text-right">Cooperadores</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-texto/10">
            {ativas.map((t) => (
              <tr key={t.ump_id}>
                <td className="py-1">{t.ump_nome}</td>
                <td className="py-1 text-right">{t.ativos}</td>
                <td className="py-1 text-right">{t.cooperadores}</td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr className="font-semibold">
              <td className="py-1">Total</td>
              <td className="py-1 text-right">{soma('ativos')}</td>
              <td className="py-1 text-right">{soma('cooperadores')}</td>
            </tr>
          </tfoot>
        </table>
      )}
    </Cartao>
  )
}

/** Faixa etária de referência (GTSI): só o admin altera. */
export function ConfigFaixaEtaria() {
  const queryClient = useQueryClient()
  const config = useConfiguracao()
  const atual = config.data?.faixa ?? FAIXA_PADRAO
  const [min, setMin] = useState<string | null>(null)
  const [max, setMax] = useState<string | null>(null)
  const [msg, setMsg] = useState<string | null>(null)

  async function salvar(e: React.FormEvent) {
    e.preventDefault()
    const nMin = Number(min ?? atual.min)
    const nMax = Number(max ?? atual.max)
    if (!Number.isInteger(nMin) || !Number.isInteger(nMax) || nMin < 0 || nMax > 120 || nMin > nMax) {
      return setMsg('Faixa inválida.')
    }
    const { error } = await supabase
      .from('configuracoes')
      .update({ faixa_idade_min: nMin, faixa_idade_max: nMax })
      .eq('id', config.data!.id)
    setMsg(error ? error.message : 'Faixa salva.')
    await queryClient.invalidateQueries({ queryKey: ['configuracoes'] })
  }

  const campo = 'mt-1 w-24 rounded-md border border-texto/30 px-3 py-2'
  return (
    <Cartao>
      <h2 className="text-lg">Faixa etária de referência</h2>
      <p className="text-sm">Sócios fora da faixa geram aviso, sem bloquear o cadastro (padrão do GTSI: 19 a 35).</p>
      <form onSubmit={salvar} className="mt-3 flex flex-wrap items-end gap-3">
        <div>
          <label htmlFor="faixa-min" className="block text-sm font-semibold">De</label>
          <input id="faixa-min" type="number" min={0} max={120} value={min ?? atual.min} onChange={(e) => setMin(e.target.value)} className={campo} />
        </div>
        <div>
          <label htmlFor="faixa-max" className="block text-sm font-semibold">Até</label>
          <input id="faixa-max" type="number" min={0} max={120} value={max ?? atual.max} onChange={(e) => setMax(e.target.value)} className={campo} />
        </div>
        <button type="submit" disabled={!config.data} className="rounded-md bg-destaque px-4 py-2 font-semibold text-branco hover:bg-destaque-escuro disabled:opacity-50">
          Salvar
        </button>
        {msg && <p aria-live="polite" className="w-full text-sm">{msg}</p>}
      </form>
    </Cartao>
  )
}
