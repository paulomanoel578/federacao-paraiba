import { zodResolver } from '@hookform/resolvers/zod'
import { useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { useForm } from 'react-hook-form'

import { Cartao } from '../../components/Cartao'
import { baixarArquivo, formatarTamanho, lerTipo, MIME, nomeArquivo, useLinksAssinados, type Extensao } from '../../lib/arquivos'
import { formatarDataHora } from '../../lib/datas'
import { supabase } from '../../lib/supabase'
import { usePerfil } from '../auth/usePerfil'
import { mensagemErro } from '../tesouraria/tesouraria'
import { useUmps } from '../umps/umps'
import {
  contarPorStatus,
  esquemaEnvio,
  pendentesDeReenvio,
  ROTULO_STATUS_ENVIO,
  ROTULO_TIPO_ENVIO,
  useEnvios,
  type DadosEnvio,
  type Envio,
  type StatusEnvio,
  type TipoEnvio,
} from './envios'

const campo = 'mt-1 w-full rounded-md border border-texto/30 px-3 py-2'
const botao = 'rounded-md border border-texto/30 px-3 py-1.5 text-sm font-semibold hover:bg-fundo disabled:opacity-50'
const botaoPrincipal = 'rounded-md bg-destaque px-4 py-2 font-semibold text-branco hover:bg-destaque-escuro disabled:opacity-50'
const ACEITOS: readonly Extensao[] = ['pdf', 'jpg', 'png', 'docx', 'xlsx']
const LIMITE = 10 * 1024 * 1024
const COR_STATUS: Record<StatusEnvio, string> = {
  enviado: 'bg-fundo text-texto',
  recebido: 'bg-marinho/10 text-marinho',
  devolvido: 'bg-destaque-suave text-destaque-escuro',
}

/**
 * UMP: presidente e secretário enviam; o tesoureiro acompanha.
 * Federação: admin e mesa veem tudo e marcam recebido ou devolvido.
 */
export function PaginaEnvios() {
  const { data: eu } = usePerfil()
  const { data: umps } = useUmps()
  const recebe = eu?.vinculos.some((v) => v.papel === 'admin_federacao' || v.papel === 'mesa_federacao') ?? false
  const umpsQueEnviam = new Set(
    eu?.vinculos.filter((v) => v.ump_id && ['presidente_ump', 'secretario_ump'].includes(v.papel)).map((v) => v.ump_id!),
  )
  const podeEnviarEm = (umps ?? []).filter((u) => umpsQueEnviam.has(u.id) && u.status === 'ativa')
  const envios = useEnvios()
  const [enviando, setEnviando] = useState<{ reenvioDe: Envio | null } | null>(null)
  const [filtro, setFiltro] = useState<StatusEnvio | 'todos'>('todos')

  const lista = envios.data ?? []
  const contagem = contarPorStatus(lista)
  const aReenviar = new Set(pendentesDeReenvio(lista).map((e) => e.id))
  const mostrados = filtro === 'todos' ? lista : lista.filter((e) => e.status === filtro)

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <h1 className="text-2xl">Envios à federação</h1>
        {podeEnviarEm.length > 0 && !enviando && (
          <button type="button" onClick={() => setEnviando({ reenvioDe: null })} className={botaoPrincipal}>Novo envio</button>
        )}
      </div>

      {enviando && (
        <Cartao>
          <h2 className="text-lg">{enviando.reenvioDe ? 'Enviar de novo' : 'Novo envio'}</h2>
          <FormEnvio umps={podeEnviarEm} reenvioDe={enviando.reenvioDe} aoConcluir={() => setEnviando(null)} />
        </Cartao>
      )}

      <div className="flex flex-wrap gap-1" role="group" aria-label="Filtrar por situação">
        {(['todos', 'enviado', 'devolvido', 'recebido'] as const).map((s) => (
          <button
            key={s}
            type="button"
            aria-pressed={filtro === s}
            onClick={() => setFiltro(s)}
            className={`${botao} ${filtro === s ? 'bg-marinho text-branco hover:bg-marinho' : ''}`}
          >
            {s === 'todos' ? `Todos (${lista.length})` : `${ROTULO_STATUS_ENVIO[s]} (${contagem[s]})`}
          </button>
        ))}
      </div>

      {envios.isPending && <p aria-live="polite">Carregando…</p>}
      {envios.isError && <p role="alert">Não foi possível carregar os envios.</p>}
      {envios.data && mostrados.length === 0 && <p>Nenhum envio nesta situação.</p>}
      <ListaEnvios
        envios={mostrados}
        recebe={recebe}
        aReenviar={aReenviar}
        podeReenviar={(e) => podeEnviarEm.some((u) => u.id === e.ump_id)}
        aoReenviar={(e) => setEnviando({ reenvioDe: e })}
      />
    </div>
  )
}

function ListaEnvios({
  envios,
  recebe,
  aReenviar,
  podeReenviar,
  aoReenviar,
}: {
  envios: Envio[]
  recebe: boolean
  aReenviar: Set<string>
  podeReenviar: (e: Envio) => boolean
  aoReenviar: (e: Envio) => void
}) {
  const links = useLinksAssinados('envios', envios.map((e) => e.path))
  return (
    <ul className="space-y-3" aria-label="Envios">
      {envios.map((e) => (
        <li key={e.id}>
          <Cartao>
            <div className="flex flex-wrap items-center gap-2 text-xs font-semibold">
              <span className="rounded bg-fundo px-2 py-0.5">{e.umps?.nome}</span>
              <span className="rounded bg-fundo px-2 py-0.5">{ROTULO_TIPO_ENVIO[e.tipo as TipoEnvio]}</span>
              <span className={`rounded px-2 py-0.5 ${COR_STATUS[e.status]}`}>{ROTULO_STATUS_ENVIO[e.status]}</span>
            </div>
            <p className="mt-2 font-semibold text-marinho">
              {e.titulo}
              {e.ano ? ` (${e.ano})` : ''}
            </p>
            <p className="text-sm text-texto/80">
              Enviado em {formatarDataHora(e.criado_em)} · {formatarTamanho(e.tamanho_bytes)}
              {e.reenvio_de ? ' · reenvio' : ''}
            </p>
            {e.respondido_em && (
              <p className="text-sm text-texto/80">
                {e.status === 'recebido' ? 'Recebido' : 'Devolvido'} em {formatarDataHora(e.respondido_em)}
              </p>
            )}
            {e.observacao && (
              <p className="mt-2 rounded-md bg-fundo p-2 text-sm">
                <span className="font-semibold">Observação da federação:</span> {e.observacao}
              </p>
            )}
            <div className="mt-3 flex flex-wrap gap-2">
              {links.data?.get(e.path) && (
                <a href={links.data.get(e.path)} target="_blank" rel="noopener noreferrer" className={botao}>Abrir</a>
              )}
              <BotaoBaixar envio={e} />
              {aReenviar.has(e.id) && podeReenviar(e) && (
                <button type="button" onClick={() => aoReenviar(e)} className={botao}>Enviar de novo</button>
              )}
            </div>
            {recebe && e.status === 'enviado' && <Responder envio={e} />}
          </Cartao>
        </li>
      ))}
    </ul>
  )
}

function BotaoBaixar({ envio: e }: { envio: Envio }) {
  const [erro, setErro] = useState<string | null>(null)
  return (
    <>
      <button
        type="button"
        className={botao}
        onClick={() =>
          baixarArquivo('envios', e.path, nomeArquivo(`${e.umps?.nome ?? 'ump'} ${e.titulo}`)).catch((x: Error) => setErro(x.message))
        }
      >
        Baixar
      </button>
      {erro && <p role="alert" className="w-full text-sm text-destaque-escuro">{erro}</p>}
    </>
  )
}

function Responder({ envio: e }: { envio: Envio }) {
  const cliente = useQueryClient()
  const [devolvendo, setDevolvendo] = useState(false)
  const [observacao, setObservacao] = useState('')
  const [erro, setErro] = useState<string | null>(null)
  const [ocupado, setOcupado] = useState(false)

  async function responder(status: 'recebido' | 'devolvido') {
    setErro(null)
    if (status === 'devolvido' && observacao.trim().length < 3) return setErro('Explique o motivo da devolução.')
    setOcupado(true)
    const { error } = await supabase.rpc('responder_envio', {
      p_envio_id: e.id,
      p_status: status,
      p_observacao: observacao.trim() || undefined,
    })
    setOcupado(false)
    if (error) return setErro(mensagemErro(error))
    await cliente.invalidateQueries({ queryKey: ['envios'] })
  }

  return (
    <div className="mt-3 border-t border-texto/10 pt-3">
      {devolvendo ? (
        <div className="space-y-2">
          <label className="block">
            <span className="font-semibold">Motivo da devolução</span>
            <textarea rows={2} className={campo} value={observacao} onChange={(x) => setObservacao(x.target.value)} />
          </label>
          <div className="flex gap-2">
            <button type="button" disabled={ocupado} onClick={() => responder('devolvido')} className={botaoPrincipal}>
              Devolver
            </button>
            <button type="button" onClick={() => setDevolvendo(false)} className={botao}>Cancelar</button>
          </div>
        </div>
      ) : (
        <div className="flex flex-wrap gap-2">
          <button type="button" disabled={ocupado} onClick={() => responder('recebido')} className={botao}>
            Marcar como recebido
          </button>
          <button type="button" onClick={() => setDevolvendo(true)} className={botao}>Devolver com observação</button>
        </div>
      )}
      {erro && <p role="alert" className="mt-2 text-sm text-destaque-escuro">{erro}</p>}
    </div>
  )
}

function FormEnvio({
  umps,
  reenvioDe,
  aoConcluir,
}: {
  umps: { id: string; nome: string }[]
  reenvioDe: Envio | null
  aoConcluir: () => void
}) {
  const cliente = useQueryClient()
  const [arquivo, setArquivo] = useState<File | null>(null)
  const [erro, setErro] = useState<string | null>(null)
  const [umpId, setUmpId] = useState(reenvioDe?.ump_id ?? umps[0]?.id ?? '')
  const form = useForm<DadosEnvio>({
    resolver: zodResolver(esquemaEnvio),
    defaultValues: {
      tipo: (reenvioDe?.tipo as TipoEnvio | undefined) ?? 'relatorio_anual',
      titulo: reenvioDe?.titulo ?? '',
      ano: reenvioDe?.ano ? String(reenvioDe.ano) : '',
    },
  })
  const erros = form.formState.errors

  async function enviar(d: DadosEnvio) {
    setErro(null)
    if (!arquivo) return setErro('Escolha o arquivo.')
    if (arquivo.size > LIMITE) return setErro('O arquivo passa de 10 MB.')
    const ext = await lerTipo(arquivo, ACEITOS)
    if (!ext) return setErro('Envie PDF, JPG, PNG, Word ou Excel.')
    const id = crypto.randomUUID()
    const path = `${umpId}/${id}.${ext}`
    const up = await supabase.storage.from('envios').upload(path, arquivo, { contentType: MIME[ext] })
    if (up.error) return setErro('Não foi possível enviar o arquivo.')
    const { error } = await supabase.rpc('registrar_envio', {
      p_envio_id: id,
      p_ump: umpId,
      p_tipo: d.tipo,
      p_titulo: d.titulo.trim(),
      p_ano: (d.ano ? Number(d.ano) : null) as number,
      p_path: path,
      p_reenvio_de: reenvioDe?.id,
    })
    if (error) return setErro(mensagemErro(error))
    await cliente.invalidateQueries({ queryKey: ['envios'] })
    aoConcluir()
  }

  return (
    <form onSubmit={form.handleSubmit(enviar)} aria-label="Envio" className="mt-4 grid gap-4 sm:grid-cols-2" noValidate>
      {reenvioDe?.observacao && (
        <p className="rounded-md bg-fundo p-2 text-sm sm:col-span-2">
          <span className="font-semibold">Motivo da devolução:</span> {reenvioDe.observacao}
        </p>
      )}
      <label className="block">
        <span className="font-semibold">UMP</span>
        <select className={campo} value={umpId} onChange={(e) => setUmpId(e.target.value)}>
          {(reenvioDe ? umps.filter((u) => u.id === reenvioDe.ump_id) : umps).map((u) => (
            <option key={u.id} value={u.id}>{u.nome}</option>
          ))}
        </select>
      </label>
      <label className="block">
        <span className="font-semibold">Tipo</span>
        <select className={campo} {...form.register('tipo')}>
          {Object.entries(ROTULO_TIPO_ENVIO).map(([v, r]) => <option key={v} value={v}>{r}</option>)}
        </select>
      </label>
      <label className="block">
        <span className="font-semibold">Título</span>
        <input className={campo} {...form.register('titulo')} />
        {erros.titulo && <span className="text-sm text-destaque-escuro">{erros.titulo.message}</span>}
      </label>
      <label className="block">
        <span className="font-semibold">Ano de referência (opcional)</span>
        <input className={campo} inputMode="numeric" maxLength={4} {...form.register('ano')} />
        {erros.ano && <span className="text-sm text-destaque-escuro">{erros.ano.message}</span>}
      </label>
      <div className="sm:col-span-2">
        <label className="block">
          <span className="font-semibold">Arquivo</span>
          <input
            type="file"
            className={campo}
            aria-describedby="ajuda-arquivo-envio"
            accept=".pdf,.jpg,.jpeg,.png,.docx,.xlsx"
            onChange={(e) => setArquivo(e.target.files?.[0] ?? null)}
          />
        </label>
        <p id="ajuda-arquivo-envio" className="text-sm text-texto/70">
          PDF, JPG, PNG, Word ou Excel, até 10 MB. Depois de enviado, não se altera.
        </p>
      </div>
      {erro && <p role="alert" className="text-destaque-escuro sm:col-span-2">{erro}</p>}
      <div className="flex gap-2 sm:col-span-2">
        <button type="submit" disabled={form.formState.isSubmitting} className={botaoPrincipal}>Enviar à federação</button>
        <button type="button" onClick={aoConcluir} className={botao}>Cancelar</button>
      </div>
    </form>
  )
}
