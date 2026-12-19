import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'

import { Cartao } from '../../components/Cartao'
import { formatarDataHora } from '../../lib/datas'
import { supabase } from '../../lib/supabase'
import { mensagemErro } from '../tesouraria/tesouraria'

const botao = 'rounded-md border border-texto/30 px-3 py-1.5 text-sm font-semibold hover:bg-fundo disabled:opacity-50'

const ROTULO_MODELO: Record<string, string> = {
  usuario_pendente: 'Novo usuário pendente',
  usuario_alocado: 'Acesso liberado',
  usuario_recusado: 'Acesso recusado',
  envio_novo: 'Novo envio',
  envio_respondido: 'Envio respondido',
  repasse_registrado: 'Repasse registrado',
  repasse_confirmado: 'Repasse confirmado',
  per_capita_prazo: 'Prazo do per capita',
}
const ROTULO_STATUS = { pendente: 'Na fila', enviando: 'Enviando', enviado: 'Enviados', falhou: 'Falharam' } as const

/** Admin: situação da fila de e-mails (sem o conteúdo dos avisos) e nova tentativa dos que falharam. */
export function PainelEmails() {
  const cliente = useQueryClient()
  const [erro, setErro] = useState<string | null>(null)
  const fila = useQuery({
    queryKey: ['email_outbox'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('email_outbox')
        .select('id, destinatario, modelo, status, tentativas, proxima_tentativa, ultimo_erro, enviado_em, criado_em')
        .order('criado_em', { ascending: false })
        .limit(200)
      if (error) throw error
      return data
    },
  })
  const lista = fila.data ?? []
  const contagem = { pendente: 0, enviando: 0, enviado: 0, falhou: 0 }
  for (const e of lista) contagem[e.status]++
  const atencao = lista.filter((e) => e.status === 'falhou' || (e.status === 'pendente' && e.tentativas > 0))

  async function reenviar(id: string) {
    setErro(null)
    const { error } = await supabase.rpc('reenviar_email', { p_id: id })
    if (error) return setErro(mensagemErro(error))
    await cliente.invalidateQueries({ queryKey: ['email_outbox'] })
  }

  return (
    <div className="space-y-6">
      <h1 className="text-2xl">E-mails automáticos</h1>
      <p className="text-sm">
        Os avisos saem a cada 5 minutos pelo Gmail da federação (até cerca de 100 por dia; o excedente sai no dia
        seguinte, às 8h). Mostra os 200 mais recentes.
      </p>
      {fila.isPending && <p aria-live="polite">Carregando…</p>}
      {fila.isError && <p role="alert">Não foi possível carregar a fila.</p>}
      <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {(Object.keys(ROTULO_STATUS) as (keyof typeof ROTULO_STATUS)[]).map((s) => (
          <Cartao key={s} className="p-4">
            <dt className="text-sm">{ROTULO_STATUS[s]}</dt>
            <dd className={`text-2xl font-semibold ${s === 'falhou' && contagem[s] > 0 ? 'text-destaque' : 'text-marinho'}`}>
              {contagem[s]}
            </dd>
          </Cartao>
        ))}
      </dl>
      {erro && <p role="alert" className="text-destaque-escuro">{erro}</p>}
      <Cartao>
        <h2 className="text-lg">Precisam de atenção</h2>
        {fila.data && atencao.length === 0 && <p className="mt-2">Nenhuma falha.</p>}
        <ul className="mt-2 divide-y divide-texto/10" aria-label="E-mails com falha">
          {atencao.map((e) => (
            <li key={e.id} className="py-3">
              <p className="font-semibold">{ROTULO_MODELO[e.modelo] ?? e.modelo}</p>
              <p className="text-sm text-texto/80">
                {e.destinatario} · criado em {formatarDataHora(e.criado_em)} · {e.tentativas} tentativa(s)
                {e.status === 'pendente' ? ` · nova tentativa em ${formatarDataHora(e.proxima_tentativa)}` : ''}
              </p>
              {e.ultimo_erro && <p className="text-sm">Erro: {e.ultimo_erro}</p>}
              {e.status === 'falhou' && (
                <button type="button" onClick={() => reenviar(e.id)} className={`${botao} mt-2`}>Tentar de novo</button>
              )}
            </li>
          ))}
        </ul>
      </Cartao>
    </div>
  )
}
