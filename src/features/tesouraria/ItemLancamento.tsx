import { useState } from 'react'

import { botao, botaoPrincipal, campo } from '../../components/estilos'
import { Icone } from '../../components/Icone'
import { formatarDataISO } from '../../lib/datas'
import { formatarCentavos } from '../../lib/moeda'
import { supabase } from '../../lib/supabase'
import { baixarComprovante, enviarComprovante } from './comprovantes'
import { mensagemErro, ROTULO_FORMA, type Lancamento } from './tesouraria'

const acao =
  'inline-flex min-h-9 items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-sm font-semibold text-primaria hover:bg-primaria/10 disabled:opacity-50'

/** Uma linha do extrato: ícone do tipo, descrição, valor com sinal e, abaixo, comprovantes e ações. */
export function ItemLancamento({
  lanc: l,
  categoria,
  estornado,
  codigoOriginal,
  podeLancar,
  podeAnexar,
  aoMudar,
}: {
  lanc: Lancamento
  categoria: string
  estornado: boolean
  codigoOriginal?: string
  podeLancar: boolean
  podeAnexar: boolean
  aoMudar: () => Promise<unknown>
}) {
  const [estornando, setEstornando] = useState(false)
  const [motivo, setMotivo] = useState('')
  const [erro, setErro] = useState<string | null>(null)
  const [ocupado, setOcupado] = useState(false)
  const comprovantes = [...l.comprovantes].sort((a, b) => a.ordem - b.ordem)
  const entrada = l.tipo === 'entrada'

  async function estornar() {
    setErro(null)
    setOcupado(true)
    const { error } = await supabase.rpc('estornar_lancamento', { p_lancamento_id: l.id, p_motivo: motivo })
    setOcupado(false)
    if (error) return setErro(mensagemErro(error))
    setEstornando(false)
    await aoMudar()
  }

  async function anexar(arquivos: FileList | null) {
    if (!arquivos?.length) return
    setErro(null)
    setOcupado(true)
    try {
      let ordem = comprovantes.length
      for (const a of Array.from(arquivos)) await enviarComprovante(l, ++ordem, a)
    } catch (e) {
      setErro((e as Error).message)
    } finally {
      setOcupado(false)
      await aoMudar()
    }
  }

  return (
    <div className="py-4">
      <div className="flex items-start gap-3">
        <span
          aria-hidden="true"
          className={`mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-full ${
            entrada ? 'bg-marinho/10 text-marinho' : 'bg-destaque-suave text-destaque-escuro'
          }`}
        >
          <Icone nome={entrada ? 'entrada' : 'saida'} />
        </span>
        <div className="min-w-0 flex-1">
          <p className="font-semibold text-texto">
            <span className="mr-2 rounded bg-texto/10 px-1.5 py-0.5 font-mono text-xs">{l.codigo}</span>
            <span className={estornado ? 'line-through decoration-texto/50' : ''}>{l.descricao}</span>
          </p>
          <p className="mt-0.5 text-sm text-texto/80">
            {formatarDataISO(l.data)} · {categoria} · {ROTULO_FORMA[l.forma_pagamento]}
            {codigoOriginal && ` · estorno do ${codigoOriginal}`}
            {estornado && ' · estornado'}
          </p>
        </div>
        <p className={`shrink-0 text-right tabular-nums font-sistema ${entrada ? 'text-marinho' : 'text-destaque-escuro'}`}>
          <span className="sr-only">{entrada ? 'Entrada' : 'Saída'} de </span>
          <span className="block text-base font-bold sm:text-lg">
            <span aria-hidden="true">{entrada ? '+ ' : '− '}</span>
            {formatarCentavos(l.valor_centavos)}
          </span>
          <span className="block text-xs font-normal" aria-hidden="true">{entrada ? 'entrada' : 'saída'}</span>
        </p>
      </div>

      <div className="mt-2 flex flex-wrap items-center gap-1 pl-13 text-sm">
        {comprovantes.length === 0 && l.estorno_de ? null : comprovantes.length === 0 ? (
          <span className="mr-1 inline-flex items-center gap-1 rounded-full bg-destaque-suave px-2.5 py-0.5 text-xs font-semibold text-destaque-escuro">
            Sem comprovante
          </span>
        ) : (
          comprovantes.map((c) => {
            const nome = c.path.split('/').pop()
            return (
              <button
                key={c.id}
                type="button"
                aria-label={`Baixar ${nome}`}
                onClick={() => baixarComprovante(c, l.codigo, c.ordem).catch((e: Error) => setErro(e.message))}
                className={acao}
              >
                <Icone nome="baixar" className="h-4 w-4" /> {nome}
              </button>
            )
          })
        )}
        {podeAnexar && (
          <label className={`${acao} cursor-pointer has-[:disabled]:opacity-50`}>
            <Icone nome="anexar" className="h-4 w-4" />
            Anexar comprovante
            <input
              type="file"
              accept="application/pdf,image/jpeg,image/png"
              multiple
              disabled={ocupado}
              className="sr-only"
              onChange={(e) => {
                void anexar(e.target.files)
                e.target.value = ''
              }}
            />
          </label>
        )}
        {podeLancar && !estornado && !l.estorno_de && !estornando && (
          <button type="button" onClick={() => setEstornando(true)} className={`${acao} ml-auto text-texto/80`}>
            Estornar
          </button>
        )}
      </div>

      {estornando && (
        <div className="mt-3 ml-13 flex flex-wrap items-end gap-2 rounded-lg bg-fundo p-3">
          <div className="grow">
            <label htmlFor={`motivo-${l.id}`} className="block text-sm font-semibold">Motivo do estorno</label>
            <input id={`motivo-${l.id}`} value={motivo} onChange={(e) => setMotivo(e.target.value)} className={campo} />
          </div>
          <button type="button" onClick={estornar} disabled={ocupado || motivo.trim().length < 3} className={botaoPrincipal}>
            Confirmar estorno
          </button>
          <button type="button" onClick={() => setEstornando(false)} className={botao}>Cancelar</button>
        </div>
      )}
      {ocupado && <p aria-live="polite" className="mt-2 pl-13 text-sm">Enviando…</p>}
      {erro && <p role="alert" className="mt-2 pl-13 text-sm text-destaque-escuro">{erro}</p>}
    </div>
  )
}
