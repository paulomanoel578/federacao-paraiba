import { zodResolver } from '@hookform/resolvers/zod'
import { useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { useForm } from 'react-hook-form'

import { Cartao } from '../../components/Cartao'
import { formatarDataISO, hojeISO } from '../../lib/datas'
import { formatarCentavos } from '../../lib/moeda'
import { supabase } from '../../lib/supabase'
import { useEscopos, type Escopo } from '../tesouraria/escopos'
import { mensagemErro, ROTULO_FORMA, type FormaPagamento } from '../tesouraria/tesouraria'
import {
  competenciasDoAno,
  configVigente,
  esquemaConfig,
  resumoCobrancas,
  ROTULO_MODALIDADE,
  ROTULO_SITUACAO,
  ROTULO_STATUS,
  rotuloCompetencia,
  situacaoPorSocio,
  useCobrancas,
  useConfigContribuicao,
  type Cobranca,
  type ConfigContribuicao,
  type ConfigValidada,
  type DadosConfig,
} from './contribuicoes'

const campo = 'mt-1 w-full rounded-md border border-texto/30 px-3 py-2'
const botao = 'rounded-md border border-texto/30 px-3 py-1.5 text-sm font-semibold hover:bg-fundo disabled:opacity-50'
const botaoPrincipal = 'rounded-md bg-destaque px-4 py-2 font-semibold text-branco hover:bg-destaque-escuro disabled:opacity-50'

export function PaginaContribuicoes() {
  const escopos = useEscopos()
  const [umpEscolhida, setUmpEscolhida] = useState<string | null>(null)
  const escopo = escopos?.find((e) => e.id === umpEscolhida) ?? escopos?.[0] ?? null
  const anoAtual = Number(hojeISO().slice(0, 4))
  const [ano, setAno] = useState(anoAtual)

  if (!escopos) return <p aria-live="polite">Carregando…</p>
  if (!escopo) return <p role="alert">As contribuições são vistas pelo tesoureiro e pelo presidente da UMP.</p>

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <h1 className="text-2xl">Contribuições</h1>
        <div className="flex flex-wrap gap-3">
          {escopos.length > 1 && (
            <div>
              <label htmlFor="ump" className="block text-sm font-semibold">UMP</label>
              <select id="ump" value={escopo.id} onChange={(e) => setUmpEscolhida(e.target.value)} className={campo}>
                {escopos.map((e) => (
                  <option key={e.id} value={e.id}>{e.nome}</option>
                ))}
              </select>
            </div>
          )}
          <div>
            <label htmlFor="ano" className="block text-sm font-semibold">Ano</label>
            <select id="ano" value={ano} onChange={(e) => setAno(Number(e.target.value))} className={campo}>
              {[anoAtual, anoAtual - 1, anoAtual - 2].map((a) => (
                <option key={a} value={a}>{a}</option>
              ))}
            </select>
          </div>
        </div>
      </div>
      {escopo.desativada && (
        <p className="rounded-md bg-texto/10 px-3 py-2 text-sm">UMP desativada: contribuições somente para leitura.</p>
      )}
      <Conteudo key={`${escopo.id}-${ano}`} escopo={escopo} ano={ano} />
    </div>
  )
}

function Conteudo({ escopo, ano }: { escopo: Escopo; ano: number }) {
  const queryClient = useQueryClient()
  const configs = useConfigContribuicao(escopo.id)
  const cobrancas = useCobrancas(escopo.id, ano)
  const hoje = hojeISO()
  const competencias = competenciasDoAno(ano, configs.data ?? [], hoje)
  const [competenciaEscolhida, setCompetencia] = useState<string | null>(null)
  const competencia = competenciaEscolhida ?? competencias.at(-1) ?? null
  const [editando, setEditando] = useState(false)
  const [erro, setErro] = useState<string | null>(null)
  const [aviso, setAviso] = useState<string | null>(null)
  const [gerando, setGerando] = useState(false)

  const atual = configVigente(configs.data ?? [], `${hoje.slice(0, 7)}-01`)
  const proxima = (configs.data ?? []).find((c) => c.vigente_desde > hoje) ?? null
  const lista = cobrancas.data ?? []
  const daCompetencia = lista.filter((c) => c.competencia === competencia)
  const resumoAno = resumoCobrancas(lista)
  const atualizar = () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: ['cobrancas', escopo.id] }),
      queryClient.invalidateQueries({ queryKey: ['lancamentos', escopo.id] }),
      queryClient.invalidateQueries({ queryKey: ['exercicios', escopo.id] }),
    ])

  async function gerar() {
    if (!competencia) return
    setErro(null)
    setAviso(null)
    setGerando(true)
    const { data, error } = await supabase.rpc('gerar_cobrancas', { p_ump: escopo.id, p_competencia: competencia })
    setGerando(false)
    if (error) return setErro(mensagemErro(error))
    const cfg = configVigente(configs.data ?? [], competencia)
    setAviso(
      data === 0
        ? 'Nenhuma cobrança nova: todos os sócios já tinham cobrança nesta competência.'
        : `${data} cobrança(s) gerada(s) para ${rotuloCompetencia(competencia, cfg?.modalidade ?? 'mensal')}.`,
    )
    await atualizar()
  }

  return (
    <>
      <Cartao>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-lg">Contribuição da UMP</h2>
            {configs.isPending && <p aria-live="polite">Carregando…</p>}
            {configs.data && !atual && !proxima && <p className="mt-1">Ainda não definida.</p>}
            {atual && <DescricaoConfig cfg={atual} />}
            {proxima && (
              <p className="mt-1 text-sm">
                A partir de {formatarDataISO(proxima.vigente_desde).slice(3)}: <DescricaoConfig cfg={proxima} inline />
              </p>
            )}
          </div>
          {escopo.podeLancar && !editando && (
            <button type="button" onClick={() => setEditando(true)} className={botao}>
              {atual || proxima ? 'Alterar' : 'Definir'}
            </button>
          )}
        </div>
        {editando && (
          <FormConfig
            umpId={escopo.id}
            atual={atual}
            aoConcluir={async () => {
              setEditando(false)
              await queryClient.invalidateQueries({ queryKey: ['config-contribuicao', escopo.id] })
            }}
            aoCancelar={() => setEditando(false)}
          />
        )}
      </Cartao>

      <Cartao>
        <h2 className="text-lg">Resumo de {ano}</h2>
        <dl className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <Valor rotulo="Devido" valor={resumoAno.devido} />
          <Valor rotulo="Recebido" valor={resumoAno.pago} />
          <Valor rotulo="Em aberto" valor={resumoAno.pendente} destaque />
          <Valor rotulo="Isento" valor={resumoAno.isento} />
        </dl>
        {lista.length > 0 && (
          <details className="mt-4">
            <summary className="cursor-pointer text-sm font-semibold">Situação por sócio</summary>
            <ul className="mt-2 divide-y divide-texto/10 text-sm" aria-label="Situação por sócio">
              {situacaoPorSocio(lista).map((s) => (
                <li key={s.socioId} className="flex flex-wrap justify-between gap-2 py-1.5">
                  <span>{s.nome}</span>
                  <span>
                    <SeloSituacao situacao={s.situacao} />
                    {s.emAberto > 0 && <span className="ml-2 tabular-nums">{formatarCentavos(s.emAberto)}</span>}
                  </span>
                </li>
              ))}
            </ul>
          </details>
        )}
      </Cartao>

      <Cartao>
        <div className="flex flex-wrap items-end gap-3">
          <h2 className="mr-auto text-lg">Cobranças</h2>
          {competencias.length > 0 && competencia && (
            <div>
              <label htmlFor="competencia" className="block text-sm font-semibold">Competência</label>
              <select id="competencia" value={competencia} onChange={(e) => setCompetencia(e.target.value)} className="mt-1 rounded-md border border-texto/30 px-3 py-1.5 text-sm">
                {competencias.map((c) => (
                  <option key={c} value={c}>{rotuloCompetencia(c, configVigente(configs.data ?? [], c)!.modalidade)}</option>
                ))}
              </select>
            </div>
          )}
          {escopo.podeLancar && competencia && (
            <button type="button" onClick={gerar} disabled={gerando} className={botaoPrincipal}>Gerar cobranças</button>
          )}
        </div>
        {configs.data && competencias.length === 0 && (
          <p className="mt-3 text-sm">Nenhuma competência em {ano}. Defina a contribuição para começar a gerar cobranças.</p>
        )}
        {aviso && <p aria-live="polite" className="mt-3 text-sm">{aviso}</p>}
        {erro && <p role="alert" className="mt-3 text-sm text-destaque-escuro">{erro}</p>}
        {cobrancas.isError && <p role="alert">Não foi possível carregar as cobranças.</p>}
        {competencia && cobrancas.data && daCompetencia.length === 0 && (
          <p className="mt-3 text-sm">Nenhuma cobrança gerada nesta competência.</p>
        )}
        <ul className="mt-3 divide-y divide-texto/10" aria-label="Cobranças da competência">
          {daCompetencia
            .sort((a, b) => (a.socios?.nome ?? '').localeCompare(b.socios?.nome ?? '', 'pt-BR'))
            .map((c) => (
              <li key={c.id}>
                <ItemCobranca cobranca={c} podeLancar={escopo.podeLancar} aoMudar={atualizar} />
              </li>
            ))}
        </ul>
      </Cartao>
    </>
  )
}

function DescricaoConfig({ cfg, inline = false }: { cfg: ConfigContribuicao; inline?: boolean }) {
  const texto = `${ROTULO_MODALIDADE[cfg.modalidade]} de ${formatarCentavos(cfg.valor_centavos)} · ${
    cfg.inclui_cooperadores ? 'ativos e cooperadores' : 'só sócios ativos'
  }`
  return inline ? <span>{texto}</span> : <p className="mt-1">{texto}</p>
}

function Valor({ rotulo, valor, destaque = false }: { rotulo: string; valor: number; destaque?: boolean }) {
  return (
    <div>
      <dt className="text-sm">{rotulo}</dt>
      <dd className={`tabular-nums ${destaque ? 'text-xl font-bold' : 'text-lg font-semibold'}`}>{formatarCentavos(valor)}</dd>
    </div>
  )
}

const corSituacao = {
  em_dia: 'bg-marinho/10 text-marinho',
  pendente: 'bg-destaque-suave text-destaque-escuro',
  isento: 'bg-texto/10',
  sem_cobranca: 'bg-texto/10',
} as const

export function SeloSituacao({ situacao }: { situacao: keyof typeof ROTULO_SITUACAO }) {
  return <span className={`rounded px-2 py-0.5 text-sm font-semibold ${corSituacao[situacao]}`}>{ROTULO_SITUACAO[situacao]}</span>
}

function ItemCobranca({ cobranca: c, podeLancar, aoMudar }: { cobranca: Cobranca; podeLancar: boolean; aoMudar: () => Promise<unknown> }) {
  const [acao, setAcao] = useState<'baixar' | 'isentar' | null>(null)
  const [data, setData] = useState(hojeISO())
  const [forma, setForma] = useState<FormaPagamento>('pix')
  const [motivo, setMotivo] = useState('')
  const [erro, setErro] = useState<string | null>(null)
  const [ocupado, setOcupado] = useState(false)

  async function executar(fn: () => PromiseLike<{ error: { code?: string; message: string } | null }>) {
    setErro(null)
    setOcupado(true)
    const { error } = await fn()
    setOcupado(false)
    if (error) return setErro(mensagemErro(error))
    setAcao(null)
    await aoMudar()
  }

  const baixar = () =>
    executar(() => supabase.rpc('baixar_cobranca', { p_cobranca_id: c.id, p_data: data, p_forma_pagamento: forma }))
  const isentar = () => executar(() => supabase.rpc('isentar_cobranca', { p_cobranca_id: c.id, p_motivo: motivo }))
  const cancelarIsencao = () => executar(() => supabase.rpc('cancelar_isencao', { p_cobranca_id: c.id }))

  return (
    <div className="py-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="font-semibold">{c.socios?.nome}</p>
          <p className="text-sm">
            {formatarCentavos(c.valor_centavos)} · {ROTULO_STATUS[c.status]}
            {c.status === 'isenta' && c.isencao_motivo && ` (${c.isencao_motivo})`}
          </p>
        </div>
        {podeLancar && acao === null && (
          <div className="flex flex-wrap gap-2">
            {c.status === 'pendente' && (
              <>
                <button type="button" onClick={() => setAcao('baixar')} className={botao}>Dar baixa</button>
                <button type="button" onClick={() => setAcao('isentar')} className={botao}>Isentar</button>
              </>
            )}
            {c.status === 'isenta' && (
              <button type="button" onClick={cancelarIsencao} disabled={ocupado} className={botao}>Desfazer isenção</button>
            )}
          </div>
        )}
      </div>
      {acao === 'baixar' && (
        <div className="mt-2 flex flex-wrap items-end gap-2">
          <div>
            <label htmlFor={`data-${c.id}`} className="block text-sm font-semibold">Data do pagamento</label>
            <input id={`data-${c.id}`} type="date" max={hojeISO()} value={data} onChange={(e) => setData(e.target.value)} className={campo} />
          </div>
          <div>
            <label htmlFor={`forma-${c.id}`} className="block text-sm font-semibold">Forma</label>
            <select id={`forma-${c.id}`} value={forma} onChange={(e) => setForma(e.target.value as FormaPagamento)} className={campo}>
              {Object.entries(ROTULO_FORMA).map(([v, r]) => (
                <option key={v} value={v}>{r}</option>
              ))}
            </select>
          </div>
          <button type="button" onClick={baixar} disabled={ocupado || !data} className={botaoPrincipal}>Confirmar baixa</button>
          <button type="button" onClick={() => setAcao(null)} className={botao}>Cancelar</button>
          <p className="w-full text-sm">A baixa registra a entrada na tesouraria automaticamente.</p>
        </div>
      )}
      {acao === 'isentar' && (
        <div className="mt-2 flex flex-wrap items-end gap-2">
          <div className="grow">
            <label htmlFor={`motivo-${c.id}`} className="block text-sm font-semibold">Motivo da isenção</label>
            <input id={`motivo-${c.id}`} value={motivo} onChange={(e) => setMotivo(e.target.value)} className={campo} />
          </div>
          <button type="button" onClick={isentar} disabled={ocupado || motivo.trim().length < 3} className={botaoPrincipal}>Confirmar isenção</button>
          <button type="button" onClick={() => setAcao(null)} className={botao}>Cancelar</button>
        </div>
      )}
      {erro && <p role="alert" className="mt-2 text-sm text-destaque-escuro">{erro}</p>}
    </div>
  )
}

function FormConfig({
  umpId,
  atual,
  aoConcluir,
  aoCancelar,
}: {
  umpId: string
  atual: ConfigContribuicao | null
  aoConcluir: () => Promise<void>
  aoCancelar: () => void
}) {
  const [erro, setErro] = useState<string | null>(null)
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<DadosConfig, unknown, ConfigValidada>({
    resolver: zodResolver(esquemaConfig),
    defaultValues: {
      modalidade: atual?.modalidade ?? 'mensal',
      valor: atual ? (atual.valor_centavos / 100).toFixed(2).replace('.', ',') : '',
      incluiCooperadores: atual?.inclui_cooperadores ?? true,
      vigenteDesde: hojeISO().slice(0, 7),
    },
  })

  async function salvar(d: ConfigValidada) {
    setErro(null)
    const { error } = await supabase.rpc('definir_contribuicao', {
      p_ump: umpId,
      p_modalidade: d.modalidade,
      p_valor_centavos: d.valorCentavos,
      p_inclui_cooperadores: d.incluiCooperadores,
      p_vigente_desde: d.vigenteDesdeISO,
    })
    if (error) return setErro(mensagemErro(error))
    await aoConcluir()
  }

  const erroCampo = (m?: string) => m && <p className="mt-1 text-sm text-destaque-escuro">{m}</p>
  return (
    <form onSubmit={handleSubmit(salvar)} className="mt-4 grid gap-4 sm:grid-cols-2" aria-label="Contribuição da UMP">
      <fieldset className="sm:col-span-2">
        <legend className="text-sm font-semibold">Modalidade</legend>
        <div className="mt-1 flex gap-4">
          {(['mensal', 'anual'] as const).map((m) => (
            <label key={m} className="flex items-center gap-2">
              <input type="radio" value={m} {...register('modalidade')} />
              {ROTULO_MODALIDADE[m]}
            </label>
          ))}
        </div>
      </fieldset>
      <div>
        <label htmlFor="c-valor" className="block text-sm font-semibold">Valor (R$)</label>
        <input id="c-valor" inputMode="decimal" placeholder="0,00" {...register('valor')} className={campo} />
        {erroCampo(errors.valor?.message)}
      </div>
      <div>
        <label htmlFor="c-desde" className="block text-sm font-semibold">Vale a partir de</label>
        <input id="c-desde" type="month" {...register('vigenteDesde')} className={campo} />
        {erroCampo(errors.vigenteDesde?.message)}
      </div>
      <label className="flex items-center gap-2 sm:col-span-2">
        <input type="checkbox" {...register('incluiCooperadores')} />
        Cobrar também dos sócios cooperadores
      </label>
      <p className="text-sm sm:col-span-2">A mudança vale dali em diante; competências já cobradas não mudam.</p>
      {erro && <p role="alert" className="text-sm text-destaque-escuro sm:col-span-2">{erro}</p>}
      <div className="flex flex-wrap gap-3 sm:col-span-2">
        <button type="submit" disabled={isSubmitting} className={botaoPrincipal}>Salvar</button>
        <button type="button" onClick={aoCancelar} className="rounded-md px-4 py-2 font-semibold text-marinho hover:bg-fundo">Cancelar</button>
      </div>
    </form>
  )
}
