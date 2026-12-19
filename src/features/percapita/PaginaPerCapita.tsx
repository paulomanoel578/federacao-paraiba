import { zodResolver } from '@hookform/resolvers/zod'
import { useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { useForm } from 'react-hook-form'

import { Cartao } from '../../components/Cartao'
import { formatarData, formatarDataISO, hojeISO } from '../../lib/datas'
import { formatarCentavos } from '../../lib/moeda'
import { supabase } from '../../lib/supabase'
import { ehPapelFederacao } from '../auth/papeis'
import { usePerfil } from '../auth/usePerfil'
import { enviarComprovante } from '../tesouraria/comprovantes'
import { useEscopos, type Escopo } from '../tesouraria/escopos'
import { mensagemErro, ROTULO_FORMA, type FormaPagamento } from '../tesouraria/tesouraria'
import {
  diasAtePrazo,
  esquemaPerCapita,
  podeCongelar,
  resumoRepasses,
  ROTULO_REPASSE,
  usePerCapita,
  useRepasses,
  type DadosPerCapita,
  type PerCapita,
  type PerCapitaValidado,
  type Repasse,
} from './percapita'

const campo = 'mt-1 w-full rounded-md border border-texto/30 px-3 py-2'
const botao = 'rounded-md border border-texto/30 px-3 py-1.5 text-sm font-semibold hover:bg-fundo disabled:opacity-50'
const botaoPrincipal = 'rounded-md bg-destaque px-4 py-2 font-semibold text-branco hover:bg-destaque-escuro disabled:opacity-50'

export function PaginaPerCapita() {
  const { data: eu } = usePerfil()
  const escopos = useEscopos()
  const anoAtual = Number(hojeISO().slice(0, 4))
  const [ano, setAno] = useState(anoAtual)
  if (!eu || !escopos) return <p aria-live="polite">Carregando…</p>

  const daFederacao = eu.vinculos.some((v) => ehPapelFederacao(v.papel))
  const tesoureiroFed = eu.vinculos.some((v) => v.papel === 'tesoureiro_federacao')
  if (!daFederacao && escopos.length === 0) {
    return <p role="alert">O per capita é visto pela federação e pelo tesoureiro e presidente da UMP.</p>
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <h1 className="text-2xl">Per capita</h1>
        <div>
          <label htmlFor="ano-pc" className="block text-sm font-semibold">Ano</label>
          <select id="ano-pc" value={ano} onChange={(e) => setAno(Number(e.target.value))} className={campo}>
            {[anoAtual + 1, anoAtual, anoAtual - 1, anoAtual - 2].map((a) => (
              <option key={a} value={a}>{a}</option>
            ))}
          </select>
        </div>
      </div>
      {daFederacao && <Federacao key={`f-${ano}`} ano={ano} tesoureiro={tesoureiroFed} />}
      {escopos.map((e) => (
        <DaUmp key={`${e.id}-${ano}`} escopo={e} ano={ano} />
      ))}
    </div>
  )
}

function Regra({ pc }: { pc: PerCapita }) {
  return (
    <dl className="mt-3 grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
      <div><dt>Valor por sócio</dt><dd className="text-lg font-semibold tabular-nums">{formatarCentavos(pc.valor_centavos)}</dd></div>
      <div><dt>Data de corte</dt><dd className="text-lg font-semibold">{formatarDataISO(pc.data_corte)}</dd></div>
      <div><dt>Prazo</dt><dd className="text-lg font-semibold">{formatarDataISO(pc.prazo)}</dd></div>
      <div><dt>Conta</dt><dd className="font-semibold">{pc.conta_cooperadores ? 'Ativos e cooperadores' : 'Só sócios ativos'}</dd></div>
    </dl>
  )
}

// ---------------------------------------------------------------------------
// Federação
// ---------------------------------------------------------------------------
function Federacao({ ano, tesoureiro }: { ano: number; tesoureiro: boolean }) {
  const queryClient = useQueryClient()
  const pc = usePerCapita(ano)
  const repasses = useRepasses(ano)
  const [editando, setEditando] = useState(false)
  const [erro, setErro] = useState<string | null>(null)
  const [ocupado, setOcupado] = useState(false)
  const hoje = hojeISO()
  const atualizar = () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: ['per-capita', ano] }),
      queryClient.invalidateQueries({ queryKey: ['repasses', ano] }),
    ])

  async function congelar() {
    setErro(null)
    setOcupado(true)
    const { error } = await supabase.rpc('congelar_per_capita', { p_ano: ano })
    setOcupado(false)
    if (error) return setErro(mensagemErro(error))
    await atualizar()
  }

  const r = resumoRepasses(repasses.data ?? [])
  return (
    <Cartao>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <h2 className="text-lg">Per capita de {ano} · federação</h2>
        {tesoureiro && pc.data && !pc.data.congelado_em && !editando && (
          <button type="button" onClick={() => setEditando(true)} className={botao}>Alterar</button>
        )}
        {tesoureiro && pc.data === null && !editando && (
          <button type="button" onClick={() => setEditando(true)} className={botaoPrincipal}>Definir o per capita</button>
        )}
      </div>
      {pc.isPending && <p aria-live="polite">Carregando…</p>}
      {pc.data === null && !editando && <p className="mt-2">Ainda não definido para {ano}.</p>}
      {pc.data && <Regra pc={pc.data} />}
      {editando && (
        <FormPerCapita
          ano={ano}
          atual={pc.data ?? null}
          aoConcluir={async () => {
            setEditando(false)
            await atualizar()
          }}
          aoCancelar={() => setEditando(false)}
        />
      )}

      {pc.data && !pc.data.congelado_em && (
        <div className="mt-4 rounded-md bg-fundo px-3 py-2 text-sm">
          {podeCongelar(pc.data, hoje) ? (
            <div className="flex flex-wrap items-center gap-3">
              <span>A data de corte chegou. Congelar conta os sócios de cada UMP em {formatarDataISO(pc.data.data_corte)} e não pode ser desfeito.</span>
              {tesoureiro && (
                <button type="button" onClick={congelar} disabled={ocupado} className={botaoPrincipal}>Congelar e calcular</button>
              )}
            </div>
          ) : (
            <span>O congelamento fica disponível a partir de {formatarDataISO(pc.data.data_corte)}.</span>
          )}
        </div>
      )}
      {pc.data?.congelado_em && <p className="mt-3 text-sm">Congelado em {formatarData(pc.data.congelado_em)}.</p>}
      {erro && <p role="alert" className="mt-2 text-sm text-destaque-escuro">{erro}</p>}

      {repasses.data && repasses.data.length > 0 && (
        <>
          <dl className="mt-4 grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
            <div><dt>Sócios</dt><dd className="text-lg font-semibold tabular-nums">{r.socios}</dd></div>
            <div><dt>Devido</dt><dd className="text-lg font-semibold tabular-nums">{formatarCentavos(r.devido)}</dd></div>
            <div><dt>Confirmado</dt><dd className="text-lg font-semibold tabular-nums">{formatarCentavos(r.confirmado)}</dd></div>
            <div><dt>A confirmar / pendente</dt><dd className="text-lg font-semibold tabular-nums">{formatarCentavos(r.aguardando)} / {formatarCentavos(r.pendente)}</dd></div>
          </dl>
          <div className="mt-3 overflow-x-auto">
            <table className="w-full text-sm" aria-label="Repasses das UMPs">
              <thead>
                <tr className="text-left">
                  <th className="py-1">UMP</th>
                  <th className="py-1 text-right">Sócios</th>
                  <th className="py-1 text-right">Valor</th>
                  <th className="py-1 pl-3">Situação</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-texto/10">
                {repasses.data.map((x) => (
                  <LinhaRepasse key={x.id} repasse={x} podeConfirmar={tesoureiro} aoMudar={atualizar} />
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </Cartao>
  )
}

function LinhaRepasse({ repasse: x, podeConfirmar, aoMudar }: { repasse: Repasse; podeConfirmar: boolean; aoMudar: () => Promise<unknown> }) {
  const [erro, setErro] = useState<string | null>(null)
  const [ocupado, setOcupado] = useState(false)

  async function confirmar() {
    setErro(null)
    setOcupado(true)
    const { error } = await supabase.rpc('confirmar_repasse', { p_repasse_id: x.id })
    setOcupado(false)
    if (error) return setErro(mensagemErro(error))
    await aoMudar()
  }

  return (
    <tr>
      <td className="py-1.5">{x.umps?.nome}</td>
      <td className="py-1.5 text-right tabular-nums">{x.qtd_ativos}</td>
      <td className="py-1.5 text-right tabular-nums">{formatarCentavos(x.valor_devido_centavos)}</td>
      <td className="py-1.5 pl-3">
        {x.valor_devido_centavos === 0 ? 'Nada a repassar' : ROTULO_REPASSE[x.status]}
        {podeConfirmar && x.status === 'registrado' && (
          <button type="button" onClick={confirmar} disabled={ocupado} className="ml-2 font-semibold text-marinho underline">
            Confirmar recebimento
          </button>
        )}
        {erro && <span role="alert" className="block text-destaque-escuro">{erro}</span>}
      </td>
    </tr>
  )
}

function FormPerCapita({
  ano,
  atual,
  aoConcluir,
  aoCancelar,
}: {
  ano: number
  atual: PerCapita | null
  aoConcluir: () => Promise<void>
  aoCancelar: () => void
}) {
  const [erro, setErro] = useState<string | null>(null)
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<DadosPerCapita, unknown, PerCapitaValidado>({
    resolver: zodResolver(esquemaPerCapita),
    defaultValues: {
      valor: atual ? (atual.valor_centavos / 100).toFixed(2).replace('.', ',') : '',
      dataCorte: atual?.data_corte ?? '',
      prazo: atual?.prazo ?? '',
      contaCooperadores: atual?.conta_cooperadores ?? false,
    },
  })

  async function salvar(d: PerCapitaValidado) {
    setErro(null)
    const { error } = await supabase.rpc('definir_per_capita', {
      p_ano: ano,
      p_valor_centavos: d.valorCentavos,
      p_data_corte: d.dataCorte,
      p_prazo: d.prazo,
      p_conta_cooperadores: d.contaCooperadores,
    })
    if (error) return setErro(mensagemErro(error))
    await aoConcluir()
  }

  const erroCampo = (m?: string) => m && <p className="mt-1 text-sm text-destaque-escuro">{m}</p>
  return (
    <form onSubmit={handleSubmit(salvar)} className="mt-4 grid gap-4 sm:grid-cols-3" aria-label={`Per capita de ${ano}`}>
      <div>
        <label htmlFor="pc-valor" className="block text-sm font-semibold">Valor por sócio (R$)</label>
        <input id="pc-valor" inputMode="decimal" placeholder="0,00" {...register('valor')} className={campo} />
        {erroCampo(errors.valor?.message)}
      </div>
      <div>
        <label htmlFor="pc-corte" className="block text-sm font-semibold">Data de corte</label>
        <input id="pc-corte" type="date" {...register('dataCorte')} className={campo} />
        {erroCampo(errors.dataCorte?.message)}
      </div>
      <div>
        <label htmlFor="pc-prazo" className="block text-sm font-semibold">Prazo do repasse</label>
        <input id="pc-prazo" type="date" {...register('prazo')} className={campo} />
        {erroCampo(errors.prazo?.message)}
      </div>
      <label className="flex items-center gap-2 sm:col-span-3">
        <input type="checkbox" {...register('contaCooperadores')} />
        Contar também os sócios cooperadores
      </label>
      {erro && <p role="alert" className="text-sm text-destaque-escuro sm:col-span-3">{erro}</p>}
      <div className="flex flex-wrap gap-3 sm:col-span-3">
        <button type="submit" disabled={isSubmitting} className={botaoPrincipal}>Salvar</button>
        <button type="button" onClick={aoCancelar} className="rounded-md px-4 py-2 font-semibold text-marinho hover:bg-fundo">Cancelar</button>
      </div>
    </form>
  )
}

// ---------------------------------------------------------------------------
// UMP
// ---------------------------------------------------------------------------
function DaUmp({ escopo, ano }: { escopo: Escopo; ano: number }) {
  const queryClient = useQueryClient()
  const pc = usePerCapita(ano)
  const repasses = useRepasses(ano, escopo.id)
  const repasse = repasses.data?.[0] ?? null
  const [registrando, setRegistrando] = useState(false)
  const [data, setData] = useState(hojeISO())
  const [forma, setForma] = useState<FormaPagamento>('pix')
  const [arquivos, setArquivos] = useState<FileList | null>(null)
  const [erro, setErro] = useState<string | null>(null)
  const [ocupado, setOcupado] = useState(false)
  const hoje = hojeISO()

  async function registrar() {
    if (!repasse) return
    setErro(null)
    setOcupado(true)
    const { data: lanc, error } = await supabase.rpc('registrar_repasse', {
      p_repasse_id: repasse.id,
      p_data: data,
      p_forma_pagamento: forma,
    })
    if (error) {
      setOcupado(false)
      return setErro(mensagemErro(error))
    }
    try {
      let ordem = 0
      for (const a of Array.from(arquivos ?? [])) await enviarComprovante(lanc, ++ordem, a)
    } catch (e) {
      setErro(`Repasse registrado (lançamento ${lanc.codigo}), mas o comprovante não foi enviado: ${(e as Error).message}. Anexe pela tesouraria.`)
    }
    setOcupado(false)
    setRegistrando(false)
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ['repasses', ano] }),
      queryClient.invalidateQueries({ queryKey: ['lancamentos', escopo.id] }),
      queryClient.invalidateQueries({ queryKey: ['exercicios', escopo.id] }),
    ])
  }

  const dias = pc.data ? diasAtePrazo(pc.data.prazo, hoje) : null
  return (
    <Cartao>
      <h2 className="text-lg">Per capita de {ano} · {escopo.nome}</h2>
      {pc.isPending && <p aria-live="polite">Carregando…</p>}
      {pc.data === null && <p className="mt-2">A federação ainda não definiu o per capita de {ano}.</p>}
      {pc.data && <Regra pc={pc.data} />}
      {pc.data && !repasse && (
        <p className="mt-3 text-sm">O valor devido é calculado pela federação a partir da data de corte ({formatarDataISO(pc.data.data_corte)}).</p>
      )}
      {repasse && (
        <div className="mt-4 rounded-md bg-fundo px-3 py-2">
          <p>
            <span className="font-semibold">{repasse.qtd_ativos} sócio(s)</span> na data de corte ·{' '}
            <span className="text-lg font-bold tabular-nums">{formatarCentavos(repasse.valor_devido_centavos)}</span>
          </p>
          <p className="text-sm">
            {repasse.valor_devido_centavos === 0 ? 'Nada a repassar.' : ROTULO_REPASSE[repasse.status]}
            {repasse.status === 'pendente' && dias !== null &&
              (dias >= 0 ? ` · faltam ${dias} dia(s) para o prazo` : ` · prazo vencido há ${-dias} dia(s)`)}
          </p>
        </div>
      )}
      {repasse?.status === 'pendente' && escopo.podeLancar && !registrando && (
        <button type="button" onClick={() => setRegistrando(true)} className={`${botaoPrincipal} mt-3`}>Registrar repasse</button>
      )}
      {registrando && (
        <div className="mt-3 grid gap-3 sm:grid-cols-3">
          <div>
            <label htmlFor={`r-data-${escopo.id}`} className="block text-sm font-semibold">Data do repasse</label>
            <input id={`r-data-${escopo.id}`} type="date" max={hoje} value={data} onChange={(e) => setData(e.target.value)} className={campo} />
          </div>
          <div>
            <label htmlFor={`r-forma-${escopo.id}`} className="block text-sm font-semibold">Forma</label>
            <select id={`r-forma-${escopo.id}`} value={forma} onChange={(e) => setForma(e.target.value as FormaPagamento)} className={campo}>
              {Object.entries(ROTULO_FORMA).map(([v, r]) => (
                <option key={v} value={v}>{r}</option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor={`r-arq-${escopo.id}`} className="block text-sm font-semibold">Comprovante (PDF, JPG ou PNG)</label>
            <input id={`r-arq-${escopo.id}`} type="file" accept="application/pdf,image/jpeg,image/png" multiple onChange={(e) => setArquivos(e.target.files)} className="mt-1 w-full text-sm" />
          </div>
          <p className="text-sm sm:col-span-3">O repasse vira uma saída na tesouraria, na categoria “Per capita à federação”.</p>
          <div className="flex flex-wrap gap-3 sm:col-span-3">
            <button type="button" onClick={registrar} disabled={ocupado || !data} className={botaoPrincipal}>Confirmar repasse</button>
            <button type="button" onClick={() => setRegistrando(false)} className={botao}>Cancelar</button>
          </div>
        </div>
      )}
      {erro && <p role="alert" className="mt-2 text-sm text-destaque-escuro">{erro}</p>}
    </Cartao>
  )
}
