import { zodResolver } from '@hookform/resolvers/zod'
import { useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { useForm } from 'react-hook-form'

import { CampoImagem } from '../../components/CampoImagem'
import { Cartao } from '../../components/Cartao'
import { hojeISO } from '../../lib/datas'
import { supabase } from '../../lib/supabase'
import { usePerfil } from '../auth/usePerfil'
import { useUmps } from '../umps/umps'
import {
  caminhoImagem,
  descreverHorario,
  esquemaProgramacao,
  gradeDoMes,
  limitesDoMes,
  partes,
  porDia,
  ROTULO_VISIBILIDADE,
  useImagemProgramacao,
  useProgramacoes,
  type DadosProgramacao,
  type Programacao,
  type ProgramacaoValidada,
} from './programacoes'

const campo = 'mt-1 w-full rounded-md border border-texto/30 px-3 py-2'
const botao = 'rounded-md border border-texto/30 px-3 py-1.5 text-sm font-semibold hover:bg-fundo disabled:opacity-50'
const botaoPrincipal = 'rounded-md bg-destaque px-4 py-2 font-semibold text-branco hover:bg-destaque-escuro disabled:opacity-50'
const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro']
const SEMANA = ['D', 'S', 'T', 'Q', 'Q', 'S', 'S']

type EscopoEdicao = { id: string; nome: string }

/** De quem o usuário pode criar programações: UMPs ativas (secretário/presidente) e a federação (admin/mesa). */
function useEscoposEdicao(): EscopoEdicao[] | null {
  const { data: eu } = usePerfil()
  const { data: umps } = useUmps()
  if (!eu || !umps) return null
  const lista: EscopoEdicao[] = []
  if (eu.vinculos.some((v) => v.papel === 'admin_federacao' || v.papel === 'mesa_federacao')) {
    lista.push({ id: 'federacao', nome: 'Federação' })
  }
  const ids = new Set(
    eu.vinculos.filter((v) => v.ump_id && ['secretario_ump', 'presidente_ump'].includes(v.papel)).map((v) => v.ump_id!),
  )
  for (const u of umps) if (ids.has(u.id) && u.status === 'ativa') lista.push({ id: u.id, nome: u.nome })
  return lista
}

export function PaginaProgramacoes() {
  const escopos = useEscoposEdicao()
  const hoje = hojeISO()
  const [ano, setAno] = useState(Number(hoje.slice(0, 4)))
  const [mes, setMes] = useState(Number(hoje.slice(5, 7)))
  const [modo, setModo] = useState<'lista' | 'calendario'>('lista')
  const [dia, setDia] = useState<string | null>(null)
  const [editando, setEditando] = useState<Programacao | 'nova' | null>(null)
  const { de, ate } = limitesDoMes(ano, mes)
  const programacoes = useProgramacoes(de, ate)
  const editaveis = new Set(escopos?.map((e) => e.id))
  const podeEditar = (p: Programacao) => editaveis.has(p.ump_id ?? 'federacao')

  function mudarMes(delta: number) {
    const total = ano * 12 + (mes - 1) + delta
    setAno(Math.floor(total / 12))
    setMes((total % 12) + 1)
    setDia(null)
  }

  const lista = programacoes.data ?? []
  const agrupado = porDia(lista)
  const mostradas = dia ? (agrupado.get(dia) ?? []) : lista

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <h1 className="text-2xl">Programações</h1>
        {escopos && escopos.length > 0 && !editando && (
          <button type="button" onClick={() => setEditando('nova')} className={botaoPrincipal}>Nova programação</button>
        )}
      </div>

      {editando && escopos && (
        <Cartao>
          <h2 className="text-lg">{editando === 'nova' ? 'Nova programação' : 'Editar programação'}</h2>
          <FormProgramacao
            escopos={escopos}
            atual={editando === 'nova' ? null : editando}
            aoConcluir={() => setEditando(null)}
            aoCancelar={() => setEditando(null)}
          />
        </Cartao>
      )}

      <div className="flex flex-wrap items-center gap-2">
        <button type="button" onClick={() => mudarMes(-1)} className={botao} aria-label="Mês anterior">‹</button>
        <p className="min-w-40 text-center text-lg font-semibold" aria-live="polite">
          {MESES[mes - 1].charAt(0).toUpperCase() + MESES[mes - 1].slice(1)} de {ano}
        </p>
        <button type="button" onClick={() => mudarMes(1)} className={botao} aria-label="Próximo mês">›</button>
        <div className="ml-auto flex gap-1" role="group" aria-label="Modo de exibição">
          {(['lista', 'calendario'] as const).map((m) => (
            <button
              key={m}
              type="button"
              aria-pressed={modo === m}
              onClick={() => setModo(m)}
              className={`${botao} ${modo === m ? 'bg-marinho text-branco hover:bg-marinho' : ''}`}
            >
              {m === 'lista' ? 'Lista' : 'Calendário'}
            </button>
          ))}
        </div>
      </div>

      {modo === 'calendario' && (
        <Calendario ano={ano} mes={mes} agrupado={agrupado} dia={dia} aoEscolher={(d) => setDia(d === dia ? null : d)} />
      )}
      {dia && (
        <p className="text-sm">
          Mostrando {dia.slice(8)}/{dia.slice(5, 7)}.{' '}
          <button type="button" onClick={() => setDia(null)} className="font-semibold text-marinho underline">Ver o mês todo</button>
        </p>
      )}

      {programacoes.isPending && <p aria-live="polite">Carregando…</p>}
      {programacoes.isError && <p role="alert">Não foi possível carregar as programações.</p>}
      {programacoes.data && mostradas.length === 0 && <p>Nenhuma programação {dia ? 'neste dia' : 'neste mês'}.</p>}
      <ul className="space-y-3" aria-label="Programações">
        {mostradas.map((p) => (
          <li key={p.id}>
            <CartaoProgramacao programacao={p} podeEditar={podeEditar(p)} aoEditar={() => setEditando(p)} />
          </li>
        ))}
      </ul>
    </div>
  )
}

function Calendario({
  ano,
  mes,
  agrupado,
  dia,
  aoEscolher,
}: {
  ano: number
  mes: number
  agrupado: Map<string, Programacao[]>
  dia: string | null
  aoEscolher: (d: string) => void
}) {
  const hoje = hojeISO()
  return (
    <Cartao className="p-3 sm:p-5">
      <table className="w-full table-fixed text-sm" aria-label={`Calendário de ${MESES[mes - 1]} de ${ano}`}>
        <thead>
          <tr>
            {SEMANA.map((s, i) => (
              <th key={i} className="py-1 text-center font-semibold">{s}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {gradeDoMes(ano, mes).map((semana, i) => (
            <tr key={i}>
              {semana.map((d, j) => {
                if (!d) return <td key={j} />
                const doDia = agrupado.get(d) ?? []
                return (
                  <td key={j} className="p-0.5 align-top">
                    <button
                      type="button"
                      onClick={() => aoEscolher(d)}
                      aria-pressed={dia === d}
                      aria-label={`${Number(d.slice(8))} de ${MESES[mes - 1]}: ${doDia.length} programação(ões)`}
                      className={`flex min-h-12 w-full flex-col items-center rounded-md p-1 sm:min-h-20 sm:items-start ${
                        dia === d ? 'bg-marinho text-branco' : d === hoje ? 'bg-destaque-suave' : 'hover:bg-fundo'
                      }`}
                    >
                      <span className="font-semibold">{Number(d.slice(8))}</span>
                      {doDia.length > 0 && (
                        <>
                          <span aria-hidden="true" className="mt-1 h-2 w-2 rounded-full bg-destaque sm:hidden" />
                          <span className="hidden w-full space-y-0.5 text-left text-xs sm:block">
                            {doDia.slice(0, 2).map((p) => (
                              <span key={p.id} className={`block truncate ${p.cancelada ? 'line-through' : ''}`}>{p.titulo}</span>
                            ))}
                            {doDia.length > 2 && <span className="block">+{doDia.length - 2}</span>}
                          </span>
                        </>
                      )}
                    </button>
                  </td>
                )
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </Cartao>
  )
}

export function CartaoProgramacao({
  programacao: p,
  podeEditar = false,
  aoEditar,
}: {
  programacao: Programacao
  podeEditar?: boolean
  aoEditar?: () => void
}) {
  const queryClient = useQueryClient()
  const imagem = useImagemProgramacao(p.imagem_path)
  const [erro, setErro] = useState<string | null>(null)
  const [confirmarApagar, setConfirmarApagar] = useState(false)
  const criadaHoje = partes(p.criado_em).data === hojeISO()
  const atualizar = () => queryClient.invalidateQueries({ queryKey: ['programacoes'] })

  async function alternarCancelada() {
    setErro(null)
    const { error } = await supabase.from('programacoes').update({ cancelada: !p.cancelada }).eq('id', p.id)
    if (error) return setErro(error.message)
    await atualizar()
  }

  async function apagar() {
    setErro(null)
    if (p.imagem_path) await supabase.storage.from('programacoes').remove([p.imagem_path])
    const { data, error } = await supabase.from('programacoes').delete().eq('id', p.id).select('id')
    if (error) return setErro(error.message)
    if (!data.length) return setErro('Só se apaga no mesmo dia do cadastro; cancele a programação.')
    await atualizar()
  }

  return (
    <div className={`overflow-hidden rounded-cartao bg-branco shadow-cartao ${p.cancelada ? 'opacity-75' : ''}`}>
      <div className="sm:flex">
        {p.imagem_path && imagem.data && (
          <img src={imagem.data} alt="" width={448} height={176} loading="lazy" className="h-44 w-full object-cover sm:h-auto sm:w-56" />
        )}
        <div className="min-w-0 flex-1 p-5">
          <div className="flex flex-wrap gap-2 text-xs font-semibold">
            <span className="rounded bg-texto/10 px-2 py-0.5">{p.umps?.nome ?? 'Federação'}</span>
            <span className={`rounded px-2 py-0.5 ${p.visibilidade === 'publica' ? 'bg-marinho/10 text-marinho' : 'bg-texto/10'}`}>
              {ROTULO_VISIBILIDADE[p.visibilidade]}
            </span>
            {p.cancelada && <span className="rounded bg-destaque-suave px-2 py-0.5 text-destaque-escuro">Cancelada</span>}
          </div>
          <h3 className={`mt-2 text-lg ${p.cancelada ? 'line-through' : ''}`}>{p.titulo}</h3>
          <p className="text-sm font-semibold">{descreverHorario(p.inicio, p.fim)}</p>
          {p.local && <p className="text-sm">{p.local}</p>}
          {p.responsavel && <p className="text-sm">Responsável: {p.responsavel}</p>}
          {p.descricao && <p className="mt-2 text-sm whitespace-pre-line">{p.descricao}</p>}
          {podeEditar && (
            <div className="mt-3 flex flex-wrap gap-2">
              <button type="button" onClick={aoEditar} className={botao}>Editar</button>
              <button type="button" onClick={alternarCancelada} className={botao}>{p.cancelada ? 'Reativar' : 'Cancelar programação'}</button>
              {criadaHoje &&
                (confirmarApagar ? (
                  <>
                    <button type="button" onClick={apagar} className="rounded-md px-3 py-1.5 text-sm font-semibold text-destaque-escuro hover:bg-destaque-suave">Confirmar exclusão</button>
                    <button type="button" onClick={() => setConfirmarApagar(false)} className={botao}>Voltar</button>
                  </>
                ) : (
                  <button type="button" onClick={() => setConfirmarApagar(true)} className={botao}>Apagar</button>
                ))}
            </div>
          )}
          {erro && <p role="alert" className="mt-2 text-sm text-destaque-escuro">{erro}</p>}
        </div>
      </div>
    </div>
  )
}

function FormProgramacao({
  escopos,
  atual,
  aoConcluir,
  aoCancelar,
}: {
  escopos: EscopoEdicao[]
  atual: Programacao | null
  aoConcluir: () => void
  aoCancelar: () => void
}) {
  const queryClient = useQueryClient()
  const imagemAtual = useImagemProgramacao(atual?.imagem_path ?? null)
  const [imagem, setImagem] = useState<Blob | null>(null)
  const [erro, setErro] = useState<string | null>(null)
  const ini = atual ? partes(atual.inicio) : null
  const fim = atual?.fim ? partes(atual.fim) : null
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<DadosProgramacao, unknown, ProgramacaoValidada>({
    resolver: zodResolver(esquemaProgramacao),
    defaultValues: {
      escopo: atual ? (atual.ump_id ?? 'federacao') : escopos.length === 1 ? escopos[0].id : '',
      titulo: atual?.titulo ?? '',
      data: ini?.data ?? hojeISO(),
      hora: ini?.hora ?? '19:00',
      dataFim: fim && fim.data !== ini?.data ? fim.data : '',
      horaFim: fim?.hora ?? '',
      local: atual?.local ?? '',
      responsavel: atual?.responsavel ?? '',
      descricao: atual?.descricao ?? '',
      visibilidade: atual?.visibilidade ?? 'interna',
    },
  })

  async function salvar(d: ProgramacaoValidada) {
    setErro(null)
    const campos = {
      titulo: d.titulo,
      descricao: d.descricao || null,
      inicio: d.inicio,
      fim: d.fim,
      local: d.local || null,
      responsavel: d.responsavel || null,
      visibilidade: d.visibilidade,
    }
    const id = atual?.id ?? crypto.randomUUID()
    const r = atual
      ? await supabase.from('programacoes').update(campos).eq('id', id)
      : await supabase.from('programacoes').insert({ id, ump_id: d.umpId, ...campos })
    if (r.error) return setErro(r.error.message)

    if (imagem) {
      const caminho = caminhoImagem(atual ? atual.ump_id : d.umpId, id)
      const envio = await supabase.storage.from('programacoes').upload(caminho, imagem, { contentType: 'image/webp', upsert: true })
      const liga = envio.error ? envio : await supabase.from('programacoes').update({ imagem_path: caminho }).eq('id', id)
      if (liga.error) {
        await queryClient.invalidateQueries({ queryKey: ['programacoes'] })
        return setErro(`Programação salva, mas a imagem não foi enviada: ${liga.error.message}`)
      }
      await queryClient.invalidateQueries({ queryKey: ['imagem-programacao', caminho] })
    }
    await queryClient.invalidateQueries({ queryKey: ['programacoes'] })
    aoConcluir()
  }

  const erroCampo = (m?: string) => m && <p className="mt-1 text-sm text-destaque-escuro">{m}</p>
  return (
    <form onSubmit={handleSubmit(salvar)} className="mt-4 grid gap-4 sm:grid-cols-2" aria-label="Programação">
      <div>
        <label htmlFor="p-escopo" className="block text-sm font-semibold">De quem</label>
        <select id="p-escopo" {...register('escopo')} className={campo}>
          {!atual && escopos.length > 1 && <option value="">Escolha…</option>}
          {escopos.filter((e) => !atual || e.id === (atual.ump_id ?? 'federacao')).map((e) => (
            <option key={e.id} value={e.id}>{e.nome}</option>
          ))}
        </select>
        {erroCampo(errors.escopo?.message)}
      </div>
      <fieldset>
        <legend className="text-sm font-semibold">Visibilidade</legend>
        <div className="mt-2 flex gap-4">
          <label className="flex items-center gap-2"><input type="radio" value="interna" {...register('visibilidade')} /> Interna</label>
          <label className="flex items-center gap-2"><input type="radio" value="publica" {...register('visibilidade')} /> Pública (site)</label>
        </div>
      </fieldset>
      <div className="sm:col-span-2">
        <label htmlFor="p-titulo" className="block text-sm font-semibold">Título</label>
        <input id="p-titulo" {...register('titulo')} className={campo} autoComplete="off" />
        {erroCampo(errors.titulo?.message)}
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label htmlFor="p-data" className="block text-sm font-semibold">Data</label>
          <input id="p-data" type="date" {...register('data')} className={campo} />
          {erroCampo(errors.data?.message)}
        </div>
        <div>
          <label htmlFor="p-hora" className="block text-sm font-semibold">Início</label>
          <input id="p-hora" type="time" {...register('hora')} className={campo} />
          {erroCampo(errors.hora?.message)}
        </div>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label htmlFor="p-data-fim" className="block text-sm font-semibold">Termina em (opcional)</label>
          <input id="p-data-fim" type="date" {...register('dataFim')} className={campo} />
        </div>
        <div>
          <label htmlFor="p-hora-fim" className="block text-sm font-semibold">Término</label>
          <input id="p-hora-fim" type="time" {...register('horaFim')} className={campo} />
          {erroCampo(errors.horaFim?.message)}
        </div>
      </div>
      <div>
        <label htmlFor="p-local" className="block text-sm font-semibold">Local</label>
        <input id="p-local" {...register('local')} className={campo} />
      </div>
      <div>
        <label htmlFor="p-resp" className="block text-sm font-semibold">Responsável</label>
        <input id="p-resp" {...register('responsavel')} className={campo} />
      </div>
      <div className="sm:col-span-2">
        <label htmlFor="p-desc" className="block text-sm font-semibold">Descrição</label>
        <textarea id="p-desc" rows={3} {...register('descricao')} className={campo} />
      </div>
      <div className="sm:col-span-2">
        <CampoImagem
          rotulo="Imagem (opcional)"
          atual={imagemAtual.data ?? null}
          max={1600}
          dica="JPG, PNG ou WebP; reduzida para 1600 px no seu aparelho."
          aoEscolher={setImagem}
        />
      </div>
      {erro && <p role="alert" className="text-sm text-destaque-escuro sm:col-span-2">{erro}</p>}
      <div className="flex flex-wrap gap-3 sm:col-span-2">
        <button type="submit" disabled={isSubmitting} className={botaoPrincipal}>Salvar</button>
        <button type="button" onClick={aoCancelar} className="rounded-md px-4 py-2 font-semibold text-marinho hover:bg-fundo">Cancelar</button>
      </div>
    </form>
  )
}
