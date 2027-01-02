import { zodResolver } from '@hookform/resolvers/zod'
import { useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { useForm, useWatch } from 'react-hook-form'

import { campo } from '../../components/estilos'
import { Cartao } from '../../components/Cartao'
import { CampoImagem } from '../../components/CampoImagem'
import { enviarImagemPublica, removerImagemPublica, urlPublica } from '../../lib/armazenamento'
import { formatarDataISO, hojeISO } from '../../lib/datas'
import { supabase } from '../../lib/supabase'
import { papelBase } from '../auth/papeis'
import { usePerfil } from '../auth/usePerfil'
import { useUmps } from '../umps/umps'
import {
  esquemaMembro,
  FEDERACAO,
  paraLinhaMembro,
  useDiretoria,
  type DadosMembro,
  type Escopo,
  type MembroDiretoria,
  type MembroValidado,
} from './diretoria'

// Sugestão de início de gestão: 1º de janeiro do ano corrente.
const inicioPadrao = `${hojeISO().slice(0, 4)}-01-01`

/** Escopos que o usuário pode editar (o banco confere de novo). */
function useEscopos() {
  const { data: eu } = usePerfil()
  const { data: umps } = useUmps()
  if (!eu || !umps) return null
  const ativas = umps.filter((u) => u.status === 'ativa')
  if (eu.ehAdmin) return [{ id: FEDERACAO, nome: 'Federação' }, ...ativas.map((u) => ({ id: u.id, nome: u.nome }))]
  const minhas = new Set(
    eu.vinculos.filter((v) => ['presidente_ump', 'secretario_ump'].includes(papelBase(v.papel))).map((v) => v.ump_id),
  )
  return ativas.filter((u) => minhas.has(u.id)).map((u) => ({ id: u.id, nome: u.nome }))
}

export function PaginaDiretoria() {
  const escopos = useEscopos()
  const [escolhido, setEscolhido] = useState<Escopo | null>(null)
  const escopo = escolhido ?? escopos?.[0]?.id ?? null
  const membros = useDiretoria(escopo)
  const [editando, setEditando] = useState<string | 'novo' | null>(null)

  if (!escopos) return <p aria-live="polite">Carregando…</p>
  if (escopos.length === 0) return <p role="alert">A diretoria é editada pelo presidente ou secretário da UMP.</p>

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <h1 className="text-2xl">Diretoria</h1>
        {escopos.length > 1 && (
          <div>
            <label htmlFor="escopo" className="block text-sm font-semibold">De</label>
            <select
              id="escopo"
              value={escopo ?? ''}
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

      <p className="rounded-md bg-destaque-suave px-3 py-2 text-sm">
        Nome e foto só aparecem no site com o consentimento da pessoa. Sem consentimento, o cadastro fica visível apenas
        para a própria UMP e a federação.
      </p>

      {editando === 'novo' ? (
        <Cartao>
          <h2 className="text-lg">Novo membro</h2>
          <FormMembro escopo={escopo!} aoFechar={() => setEditando(null)} />
        </Cartao>
      ) : (
        <button
          type="button"
          onClick={() => setEditando('novo')}
          className="rounded-md bg-destaque px-4 py-2 font-semibold text-branco hover:bg-destaque-escuro"
        >
          Adicionar membro
        </button>
      )}

      {membros.isPending && <p aria-live="polite">Carregando…</p>}
      {membros.isError && <p role="alert">Não foi possível carregar a diretoria.</p>}
      <ul className="space-y-3">
        {membros.data?.map((m) => (
          <li key={m.id}>
            <Cartao>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  {m.foto_path && <img src={urlPublica(m.foto_path)!} alt="" className="h-12 w-12 rounded-full object-cover" />}
                  <div>
                    <p className="font-semibold">{m.nome}</p>
                    <p className="text-sm">
                      {m.cargo} · gestão desde {formatarDataISO(m.gestao_inicio)}
                      {m.gestao_fim ? ` até ${formatarDataISO(m.gestao_fim)}` : ''}
                    </p>
                    <p className="text-xs text-texto/80">{m.publicar ? 'Publicado no site (com consentimento)' : 'Não publicado'}</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setEditando(editando === m.id ? null : m.id)}
                  className="rounded-md border border-texto/30 px-3 py-1.5 text-sm font-semibold hover:bg-fundo"
                >
                  {editando === m.id ? 'Fechar' : 'Editar'}
                </button>
              </div>
              {editando === m.id && <FormMembro escopo={escopo!} membro={m} aoFechar={() => setEditando(null)} />}
            </Cartao>
          </li>
        ))}
      </ul>
    </div>
  )
}

function FormMembro({ escopo, membro, aoFechar }: { escopo: Escopo; membro?: MembroDiretoria; aoFechar: () => void }) {
  const queryClient = useQueryClient()
  const [foto, setFoto] = useState<Blob | null>(null)
  const [erro, setErro] = useState<string | null>(null)
  const [confirmarExclusao, setConfirmarExclusao] = useState(false)
  const {
    register,
    handleSubmit,
    control,
    formState: { errors, isSubmitting },
  } = useForm<DadosMembro, unknown, MembroValidado>({
    resolver: zodResolver(esquemaMembro),
    defaultValues: {
      nome: membro?.nome ?? '',
      cargo: membro?.cargo ?? '',
      ordem: String(membro?.ordem ?? 0),
      gestaoInicio: membro?.gestao_inicio ?? inicioPadrao,
      gestaoFim: membro?.gestao_fim ?? '',
      instagram: membro?.instagram ?? '',
      publicar: membro?.publicar ?? false,
    },
  })
  const publicar = useWatch({ control, name: 'publicar' })
  const atualizar = () => queryClient.invalidateQueries({ queryKey: ['diretoria'] })

  async function salvar(d: MembroValidado) {
    setErro(null)
    const linha = paraLinhaMembro(escopo, d)
    // Sem consentimento a foto sai junto (fica em bucket público).
    const tirarFoto = !d.publicar && !!membro?.foto_path
    const r = membro
      ? await supabase
          .from('diretorias')
          .update({ ...linha, ...(tirarFoto ? { foto_path: null } : {}) })
          .eq('id', membro.id)
          .select('id')
          .single()
      : await supabase.from('diretorias').insert(linha).select('id').single()
    if (r.error) return setErro(r.error.message)
    if (tirarFoto) await removerImagemPublica(membro?.foto_path)

    if (foto && d.publicar) {
      try {
        const caminho = await enviarImagemPublica(`diretorias/${escopo}`, foto)
        const { error } = await supabase.from('diretorias').update({ foto_path: caminho }).eq('id', r.data.id)
        if (error) throw error
        if (!tirarFoto) await removerImagemPublica(membro?.foto_path)
      } catch (e) {
        setErro(`Dados salvos, mas a foto falhou: ${e instanceof Error ? e.message : ''}`)
        await atualizar()
        return
      }
    }
    await atualizar()
    aoFechar()
  }

  async function excluir() {
    if (!membro) return
    const { error } = await supabase.from('diretorias').delete().eq('id', membro.id)
    if (error) return setErro(error.message)
    await removerImagemPublica(membro.foto_path)
    await atualizar()
    aoFechar()
  }

  const id = (c: string) => `${c}-${membro?.id ?? 'novo'}`
  return (
    <form onSubmit={handleSubmit(salvar)} className="mt-4 grid gap-4 sm:grid-cols-2" aria-label={membro ? `Editar ${membro.nome}` : 'Novo membro'}>
      <div>
        <label htmlFor={id('nome')} className="block text-sm font-semibold">Nome</label>
        <input id={id('nome')} {...register('nome')} className={campo} />
        {errors.nome && <p className="mt-1 text-sm text-destaque-escuro">{errors.nome.message}</p>}
      </div>
      <div>
        <label htmlFor={id('cargo')} className="block text-sm font-semibold">Cargo</label>
        <input id={id('cargo')} {...register('cargo')} className={campo} placeholder="Presidente, Secretário…" />
        {errors.cargo && <p className="mt-1 text-sm text-destaque-escuro">{errors.cargo.message}</p>}
      </div>
      <div>
        <label htmlFor={id('inicio')} className="block text-sm font-semibold">Início da gestão</label>
        <input id={id('inicio')} type="date" {...register('gestaoInicio')} className={campo} />
        {errors.gestaoInicio && <p className="mt-1 text-sm text-destaque-escuro">{errors.gestaoInicio.message}</p>}
      </div>
      <div>
        <label htmlFor={id('fim')} className="block text-sm font-semibold">Fim da gestão (opcional)</label>
        <input id={id('fim')} type="date" {...register('gestaoFim')} className={campo} />
        {errors.gestaoFim && <p className="mt-1 text-sm text-destaque-escuro">{errors.gestaoFim.message}</p>}
      </div>
      <div>
        <label htmlFor={id('insta')} className="block text-sm font-semibold">Instagram (opcional)</label>
        <input id={id('insta')} {...register('instagram')} className={campo} placeholder="@" />
        {errors.instagram && <p className="mt-1 text-sm text-destaque-escuro">{errors.instagram.message}</p>}
      </div>
      <div>
        <label htmlFor={id('ordem')} className="block text-sm font-semibold">Ordem de exibição</label>
        <input id={id('ordem')} type="number" min={0} max={99} {...register('ordem')} className={campo} />
      </div>
      <label className="flex items-start gap-3 sm:col-span-2">
        <input type="checkbox" {...register('publicar')} className="mt-1 h-5 w-5" />
        <span>
          <strong>A pessoa consentiu</strong> em ter nome, cargo, Instagram e foto publicados no site da federação.
          <span className="block text-xs text-texto/80">Desmarcar retira do site e apaga a foto.</span>
        </span>
      </label>
      <div className="sm:col-span-2">
        <CampoImagem
          rotulo="Foto (opcional)"
          atual={urlPublica(membro?.foto_path)}
          max={800}
          redonda
          desabilitado={!publicar}
          dica={publicar ? 'Será reduzida para 800 px e convertida para WebP.' : 'Disponível somente com consentimento.'}
          aoEscolher={setFoto}
        />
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
        {membro &&
          (confirmarExclusao ? (
            <button type="button" onClick={excluir} className="ml-auto rounded-md px-4 py-2 font-semibold text-destaque-escuro hover:bg-destaque-suave">
              Confirmar exclusão
            </button>
          ) : (
            <button type="button" onClick={() => setConfirmarExclusao(true)} className="ml-auto rounded-md px-4 py-2 font-semibold text-destaque-escuro hover:bg-destaque-suave">
              Excluir
            </button>
          ))}
      </div>
    </form>
  )
}
