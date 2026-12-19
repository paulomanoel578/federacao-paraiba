import { zodResolver } from '@hookform/resolvers/zod'
import { useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { useForm, useWatch } from 'react-hook-form'

import { Cartao } from '../../components/Cartao'
import { calcularIdade, formatarDataISO, hojeISO } from '../../lib/datas'
import { supabase } from '../../lib/supabase'
import { usePerfil } from '../auth/usePerfil'
import { useUmps } from '../umps/umps'
import { ContasSocios } from './ContasSocios'
import { baixarTexto, csvDeSocios } from './csv'
import { ImportarSocios } from './ImportarSocios'
import {
  aniversariantes,
  avisoFaixa,
  esquemaSocio,
  FAIXA_PADRAO,
  paraLinhaSocio,
  ROTULO_CATEGORIA,
  ROTULO_SITUACAO,
  useConfiguracao,
  useSocios,
  type DadosSocio,
  type Faixa,
  type Socio,
  type SocioValidado,
} from './socios'

const campo = 'mt-1 w-full rounded-md border border-texto/30 px-3 py-2'
const botao = 'rounded-md border border-texto/30 px-3 py-1.5 text-sm font-semibold hover:bg-fundo'
const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro']

/** UMPs cujos sócios o usuário vê; edita só o secretário de UMP ativa (o banco confere de novo). */
function useEscopos() {
  const { data: eu } = usePerfil()
  const { data: umps } = useUmps()
  if (!eu || !umps) return null
  const papeis = new Map<string, Set<string>>()
  for (const v of eu.vinculos) {
    if (!v.ump_id || !['secretario_ump', 'presidente_ump', 'tesoureiro_ump'].includes(v.papel)) continue
    papeis.set(v.ump_id, (papeis.get(v.ump_id) ?? new Set()).add(v.papel))
  }
  return umps
    .filter((u) => papeis.has(u.id))
    .map((u) => ({
      id: u.id,
      nome: u.nome,
      desativada: u.status === 'desativada',
      podeEditar: u.status === 'ativa' && papeis.get(u.id)!.has('secretario_ump'),
    }))
}

export function PaginaSocios() {
  const escopos = useEscopos()
  const [escolhido, setEscolhido] = useState<string | null>(null)
  const escopo = escopos?.find((e) => e.id === escolhido) ?? escopos?.[0] ?? null
  const socios = useSocios(escopo?.id ?? null)
  const faixa = useConfiguracao().data?.faixa ?? FAIXA_PADRAO
  const [editando, setEditando] = useState<string | 'novo' | 'importar' | null>(null)
  const [busca, setBusca] = useState('')
  const [situacao, setSituacao] = useState<'arrolado' | 'desligado' | 'todos'>('arrolado')
  const [categoria, setCategoria] = useState<'ativo' | 'cooperador' | 'todas'>('todas')

  if (!escopos) return <p aria-live="polite">Carregando…</p>
  if (!escopo) return <p role="alert">Os sócios são vistos pelo secretário, presidente e tesoureiro da UMP.</p>

  const hoje = hojeISO()
  const mes = Number(hoje.slice(5, 7))
  const termo = busca.trim().toLocaleLowerCase('pt-BR')
  const lista = (socios.data ?? []).filter(
    (s) =>
      (situacao === 'todos' || s.situacao === situacao) &&
      (categoria === 'todas' || s.categoria === categoria) &&
      (!termo || s.nome.toLocaleLowerCase('pt-BR').includes(termo)),
  )
  const doMes = aniversariantes(socios.data ?? [], mes)
  const arrolados = (socios.data ?? []).filter((s) => s.situacao === 'arrolado')

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl">Sócios</h1>
          {socios.data && (
            <p className="text-sm">
              {arrolados.filter((s) => s.categoria === 'ativo').length} ativos ·{' '}
              {arrolados.filter((s) => s.categoria === 'cooperador').length} cooperadores
            </p>
          )}
        </div>
        {escopos.length > 1 && (
          <div>
            <label htmlFor="ump" className="block text-sm font-semibold">UMP</label>
            <select
              id="ump"
              value={escopo.id}
              onChange={(e) => {
                setEscolhido(e.target.value)
                setEditando(null)
              }}
              className="mt-1 rounded-md border border-texto/30 px-3 py-2"
            >
              {escopos.map((e) => (
                <option key={e.id} value={e.id}>
                  {e.nome}
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      {escopo.desativada && (
        <p className="rounded-md bg-texto/10 px-3 py-2 text-sm">UMP desativada: cadastro somente para leitura.</p>
      )}

      <Cartao>
        <h2 className="text-lg">Aniversariantes de {MESES[mes - 1]}</h2>
        {doMes.length === 0 ? (
          <p className="mt-2 text-sm">Nenhum aniversariante neste mês.</p>
        ) : (
          <ul className="mt-2 space-y-1">
            {doMes.map((s) => (
              <li key={s.id}>
                <span className="font-semibold">{s.data_nascimento.slice(8)}/{s.data_nascimento.slice(5, 7)}</span> {s.nome}
              </li>
            ))}
          </ul>
        )}
      </Cartao>

      {escopo.podeEditar && socios.data && <ContasSocios umpId={escopo.id} socios={socios.data} />}

      <div className="flex flex-wrap gap-2">
        {escopo.podeEditar && (
          <>
            <button
              type="button"
              onClick={() => setEditando('novo')}
              className="rounded-md bg-destaque px-4 py-2 font-semibold text-branco hover:bg-destaque-escuro"
            >
              Novo sócio
            </button>
            <button type="button" onClick={() => setEditando(editando === 'importar' ? null : 'importar')} className={botao}>
              Importar CSV
            </button>
          </>
        )}
        <button
          type="button"
          disabled={!lista.length}
          onClick={() => baixarTexto(`socios-${escopo.nome.toLowerCase().replace(/\W+/g, '-')}-${hoje}.csv`, csvDeSocios(lista))}
          className={`${botao} disabled:opacity-50`}
        >
          Exportar CSV
        </button>
      </div>

      {editando === 'novo' && (
        <Cartao>
          <h2 className="text-lg">Novo sócio</h2>
          <FormSocio umpId={escopo.id} faixa={faixa} aoFechar={() => setEditando(null)} />
        </Cartao>
      )}
      {editando === 'importar' && (
        <Cartao>
          <ImportarSocios umpId={escopo.id} aoConcluir={() => setEditando(null)} />
        </Cartao>
      )}

      <div className="grid gap-3 sm:grid-cols-3">
        <div>
          <label htmlFor="busca" className="block text-sm font-semibold">Buscar</label>
          <input id="busca" type="search" value={busca} onChange={(e) => setBusca(e.target.value)} className={campo} placeholder="Nome" />
        </div>
        <div>
          <label htmlFor="f-situacao" className="block text-sm font-semibold">Situação</label>
          <select id="f-situacao" value={situacao} onChange={(e) => setSituacao(e.target.value as typeof situacao)} className={campo}>
            <option value="arrolado">Arrolados</option>
            <option value="desligado">Desligados</option>
            <option value="todos">Todos</option>
          </select>
        </div>
        <div>
          <label htmlFor="f-categoria" className="block text-sm font-semibold">Categoria</label>
          <select id="f-categoria" value={categoria} onChange={(e) => setCategoria(e.target.value as typeof categoria)} className={campo}>
            <option value="todas">Todas</option>
            <option value="ativo">Ativos</option>
            <option value="cooperador">Cooperadores</option>
          </select>
        </div>
      </div>

      {socios.isPending && <p aria-live="polite">Carregando…</p>}
      {socios.isError && <p role="alert">Não foi possível carregar os sócios.</p>}
      {socios.data && lista.length === 0 && <p>Nenhum sócio encontrado.</p>}
      <ul className="space-y-3" aria-label="Lista de sócios">
        {lista.map((s) => (
          <li key={s.id}>
            <ItemSocio
              socio={s}
              faixa={faixa}
              podeEditar={escopo.podeEditar}
              aberto={editando === s.id}
              alternar={() => setEditando(editando === s.id ? null : s.id)}
            />
          </li>
        ))}
      </ul>
    </div>
  )
}

function ItemSocio({
  socio: s,
  faixa,
  podeEditar,
  aberto,
  alternar,
}: {
  socio: Socio
  faixa: Faixa
  podeEditar: boolean
  aberto: boolean
  alternar: () => void
}) {
  const hoje = hojeISO()
  const aviso = s.situacao === 'arrolado' ? avisoFaixa(s.data_nascimento, faixa, hoje) : null
  return (
    <Cartao className={s.situacao === 'desligado' ? 'opacity-75' : ''}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="font-semibold">{s.nome}</p>
          <p className="text-sm">
            {calcularIdade(s.data_nascimento, hoje)} anos · {ROTULO_CATEGORIA[s.categoria]} · {ROTULO_SITUACAO[s.situacao]}
            {s.desligado_em ? ` em ${formatarDataISO(s.desligado_em)}` : ` desde ${formatarDataISO(s.admitido_em)}`}
          </p>
          {aviso && <p className="mt-1 text-sm font-semibold text-destaque-escuro">⚠ {aviso}</p>}
        </div>
        {podeEditar && (
          <button type="button" onClick={alternar} className={botao}>
            {aberto ? 'Fechar' : 'Editar'}
          </button>
        )}
      </div>
      {aberto && <FormSocio umpId={s.ump_id} socio={s} faixa={faixa} aoFechar={alternar} />}
    </Cartao>
  )
}

function FormSocio({ umpId, socio, faixa, aoFechar }: { umpId: string; socio?: Socio; faixa: Faixa; aoFechar: () => void }) {
  const queryClient = useQueryClient()
  const [erro, setErro] = useState<string | null>(null)
  const [confirmarExclusao, setConfirmarExclusao] = useState(false)
  const {
    register,
    handleSubmit,
    control,
    formState: { errors, isSubmitting },
  } = useForm<DadosSocio, unknown, SocioValidado>({
    resolver: zodResolver(esquemaSocio),
    defaultValues: {
      nome: socio?.nome ?? '',
      dataNascimento: socio?.data_nascimento ?? '',
      categoria: socio?.categoria ?? 'ativo',
      situacao: socio?.situacao ?? 'arrolado',
      admitidoEm: socio?.admitido_em ?? hojeISO(),
      desligadoEm: socio?.desligado_em ?? '',
      telefone: socio?.telefone ?? '',
      email: socio?.email ?? '',
    },
  })
  const [nascimento, situacao] = useWatch({ control, name: ['dataNascimento', 'situacao'] })
  const aviso = /^\d{4}-\d{2}-\d{2}$/.test(nascimento) ? avisoFaixa(nascimento, faixa) : null
  // Excluir só corrige cadastro feito por engano hoje; depois disso, desliga-se o sócio.
  const criadoHoje = !!socio && hojeISO(new Date(socio.criado_em)) === hojeISO()
  const atualizar = () => queryClient.invalidateQueries({ queryKey: ['socios', umpId] })

  async function salvar(d: SocioValidado) {
    setErro(null)
    const linha = paraLinhaSocio(d)
    const { error } = socio
      ? await supabase.from('socios').update(linha).eq('id', socio.id)
      : await supabase.from('socios').insert({ ...linha, ump_id: umpId })
    if (error) return setErro(error.code === '23505' ? 'Já existe sócio com esse nome e data de nascimento.' : error.message)
    await atualizar()
    aoFechar()
  }

  async function excluir() {
    if (!socio) return
    const { data, error } = await supabase.from('socios').delete().eq('id', socio.id).select('id')
    if (error) return setErro(error.message)
    if (!data.length) return setErro('Só é possível excluir no mesmo dia do cadastro. Use o desligamento.')
    await atualizar()
    aoFechar()
  }

  const id = (c: string) => `${c}-${socio?.id ?? 'novo'}`
  const erroCampo = (m?: string) => m && <p className="mt-1 text-sm text-destaque-escuro">{m}</p>
  return (
    <form onSubmit={handleSubmit(salvar)} className="mt-4 grid gap-4 sm:grid-cols-2" aria-label={socio ? `Editar ${socio.nome}` : 'Novo sócio'}>
      <div className="sm:col-span-2">
        <label htmlFor={id('nome')} className="block text-sm font-semibold">Nome</label>
        <input id={id('nome')} {...register('nome')} className={campo} autoComplete="off" />
        {erroCampo(errors.nome?.message)}
      </div>
      <div>
        <label htmlFor={id('nasc')} className="block text-sm font-semibold">Data de nascimento</label>
        <input id={id('nasc')} type="date" {...register('dataNascimento')} className={campo} />
        {erroCampo(errors.dataNascimento?.message)}
        {aviso && <p className="mt-1 text-sm font-semibold text-destaque-escuro">⚠ {aviso}. Pode salvar mesmo assim.</p>}
      </div>
      <div>
        <label htmlFor={id('cat')} className="block text-sm font-semibold">Categoria</label>
        <select id={id('cat')} {...register('categoria')} className={campo}>
          <option value="ativo">Ativo</option>
          <option value="cooperador">Cooperador</option>
        </select>
      </div>
      <div>
        <label htmlFor={id('adm')} className="block text-sm font-semibold">Data de admissão</label>
        <input id={id('adm')} type="date" {...register('admitidoEm')} className={campo} />
        {erroCampo(errors.admitidoEm?.message)}
      </div>
      <div>
        <label htmlFor={id('sit')} className="block text-sm font-semibold">Situação</label>
        <select id={id('sit')} {...register('situacao')} className={campo}>
          <option value="arrolado">Arrolado</option>
          <option value="desligado">Desligado</option>
        </select>
      </div>
      {situacao === 'desligado' && (
        <div>
          <label htmlFor={id('desl')} className="block text-sm font-semibold">Data de desligamento</label>
          <input id={id('desl')} type="date" {...register('desligadoEm')} className={campo} />
          {erroCampo(errors.desligadoEm?.message)}
        </div>
      )}
      <div>
        <label htmlFor={id('tel')} className="block text-sm font-semibold">Telefone (opcional)</label>
        <input id={id('tel')} type="tel" {...register('telefone')} className={campo} autoComplete="off" />
        {erroCampo(errors.telefone?.message)}
      </div>
      <div>
        <label htmlFor={id('email')} className="block text-sm font-semibold">E-mail (opcional)</label>
        <input id={id('email')} type="email" {...register('email')} className={campo} autoComplete="off" />
        {erroCampo(errors.email?.message)}
      </div>
      {erro && (
        <p role="alert" className="text-sm text-destaque-escuro sm:col-span-2">
          {erro}
        </p>
      )}
      <div className="flex flex-wrap gap-3 sm:col-span-2">
        <button type="submit" disabled={isSubmitting} className="rounded-md bg-destaque px-4 py-2 font-semibold text-branco hover:bg-destaque-escuro disabled:opacity-50">
          Salvar
        </button>
        <button type="button" onClick={aoFechar} className="rounded-md px-4 py-2 font-semibold text-marinho hover:bg-fundo">
          Cancelar
        </button>
        {criadoHoje &&
          (confirmarExclusao ? (
            <button type="button" onClick={excluir} className="ml-auto rounded-md px-4 py-2 font-semibold text-destaque-escuro hover:bg-destaque-suave">
              Confirmar exclusão
            </button>
          ) : (
            <button type="button" onClick={() => setConfirmarExclusao(true)} className="ml-auto rounded-md px-4 py-2 font-semibold text-destaque-escuro hover:bg-destaque-suave">
              Excluir (cadastro de hoje)
            </button>
          ))}
      </div>
    </form>
  )
}
