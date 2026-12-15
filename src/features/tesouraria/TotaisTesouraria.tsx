import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'

import { Cartao } from '../../components/Cartao'
import { hojeISO } from '../../lib/datas'
import { formatarCentavos } from '../../lib/moeda'
import { supabase } from '../../lib/supabase'
import { mensagemErro } from './tesouraria'

/** Para a federação: situação do exercício e saldo de cada UMP, sem lançamentos. O admin reabre ano fechado. */
export function TotaisTesouraria({ podeReabrir = false }: { podeReabrir?: boolean }) {
  const anoAtual = Number(hojeISO().slice(0, 4))
  const [ano, setAno] = useState(anoAtual)
  const totais = useQuery({
    queryKey: ['totais-tesouraria', ano],
    queryFn: async () => {
      const { data, error } = await supabase.rpc('totais_tesouraria', { p_ano: ano })
      if (error) throw error
      return data
    },
  })

  return (
    <Cartao>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <h2 className="text-lg">Tesouraria das UMPs</h2>
        <div>
          <label htmlFor="ano-totais" className="block text-sm font-semibold">Ano</label>
          <select id="ano-totais" value={ano} onChange={(e) => setAno(Number(e.target.value))} className="mt-1 rounded-md border border-texto/30 px-3 py-1.5 text-sm">
            {[anoAtual, anoAtual - 1, anoAtual - 2].map((a) => (
              <option key={a} value={a}>{a}</option>
            ))}
          </select>
        </div>
      </div>
      {totais.isPending && <p aria-live="polite">Carregando…</p>}
      {totais.isError && <p role="alert">Não foi possível carregar os totais.</p>}
      {totais.data && (
        <table className="mt-3 w-full text-sm" aria-label="Tesouraria das UMPs">
          <thead>
            <tr className="text-left">
              <th className="py-1">UMP</th>
              <th className="py-1">Exercício</th>
              <th className="py-1 text-right">Saldo</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-texto/10">
            {totais.data.map((t) => (
              <tr key={t.ump_id}>
                <td className="py-1">{t.ump_nome}</td>
                <td className="py-1">
                  {!t.aberto ? 'não aberto' : t.fechado ? 'fechado' : 'aberto'}
                  {podeReabrir && t.fechado && <Reabrir umpId={t.ump_id} umpNome={t.ump_nome} ano={ano} />}
                </td>
                <td className="py-1 text-right tabular-nums">{t.saldo_centavos === null ? '—' : formatarCentavos(t.saldo_centavos)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </Cartao>
  )
}

function Reabrir({ umpId, umpNome, ano }: { umpId: string; umpNome: string; ano: number }) {
  const queryClient = useQueryClient()
  const [aberto, setAberto] = useState(false)
  const [motivo, setMotivo] = useState('')
  const [erro, setErro] = useState<string | null>(null)

  async function reabrir() {
    setErro(null)
    const { error } = await supabase.rpc('reabrir_exercicio', { p_ump: umpId, p_ano: ano, p_motivo: motivo })
    if (error) return setErro(mensagemErro(error))
    setAberto(false)
    await queryClient.invalidateQueries({ queryKey: ['totais-tesouraria', ano] })
  }

  if (!aberto)
    return (
      <button type="button" onClick={() => setAberto(true)} className="ml-2 text-sm font-semibold text-marinho underline">
        Reabrir
      </button>
    )
  return (
    <div className="mt-2 space-y-2">
      <label htmlFor={`motivo-${umpId}`} className="block text-sm font-semibold">Motivo da reabertura ({umpNome}, {ano})</label>
      <input id={`motivo-${umpId}`} value={motivo} onChange={(e) => setMotivo(e.target.value)} className="w-full rounded-md border border-texto/30 px-2 py-1" />
      <div className="flex gap-2">
        <button type="button" onClick={reabrir} disabled={motivo.trim().length < 3} className="rounded-md bg-destaque px-3 py-1 font-semibold text-branco disabled:opacity-50">
          Confirmar reabertura
        </button>
        <button type="button" onClick={() => setAberto(false)} className="rounded-md px-3 py-1 font-semibold">Cancelar</button>
      </div>
      {erro && <p role="alert" className="text-destaque-escuro">{erro}</p>}
    </div>
  )
}
