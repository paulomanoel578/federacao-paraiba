import { zodResolver } from '@hookform/resolvers/zod'
import { useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { useForm } from 'react-hook-form'

import { Cartao } from '../../components/Cartao'
import { CampoImagem } from '../../components/CampoImagem'
import { enviarImagemPublica, removerImagemPublica, urlPublica } from '../../lib/armazenamento'
import { formatarDataISO } from '../../lib/datas'
import { supabase } from '../../lib/supabase'
import { usePerfil } from '../auth/usePerfil'
import { MUNICIPIOS } from '../mapa/municipios'
import { esquemaUmp, paraLinhaUmp, useUmps, type DadosUmp, type Ump } from './umps'

const campo = 'mt-1 w-full rounded-md border border-texto/30 px-3 py-2'

export function AdminUmps() {
  const { data: eu } = usePerfil()
  const umps = useUmps()
  const [editando, setEditando] = useState<string | 'nova' | null>(null)

  if (eu && !eu.ehAdmin) return <p role="alert">Acesso restrito ao administrador da federação.</p>
  if (umps.isPending) return <p aria-live="polite">Carregando…</p>
  if (umps.isError) return <p role="alert">Não foi possível carregar as UMPs.</p>

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl">UMPs</h1>
        {editando !== 'nova' && (
          <button
            type="button"
            onClick={() => setEditando('nova')}
            className="rounded-md bg-destaque px-4 py-2 font-semibold text-branco hover:bg-destaque-escuro"
          >
            Nova UMP
          </button>
        )}
      </div>

      {editando === 'nova' && (
        <Cartao>
          <h2 className="text-lg">Nova UMP</h2>
          <FormUmp aoFechar={() => setEditando(null)} />
        </Cartao>
      )}

      <ul className="space-y-4">
        {umps.data.map((u) => (
          <li key={u.id}>
            <Cartao className={u.status === 'desativada' ? 'opacity-80' : ''}>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  {u.logo_path && <img src={urlPublica(u.logo_path)!} alt="" className="h-12 w-12 rounded-md object-contain" />}
                  <div>
                    <h2 className="text-lg">
                      {u.nome}{' '}
                      {u.status === 'desativada' && (
                        <span className="ml-1 rounded bg-texto/10 px-2 py-0.5 align-middle font-sistema text-xs font-semibold text-texto uppercase">
                          Desativada
                        </span>
                      )}
                    </h2>
                    <p className="text-sm">
                      {u.cidade}
                      {u.igreja ? ` · ${u.igreja}` : ''}
                      {u.data_organizacao ? ` · organizada em ${formatarDataISO(u.data_organizacao)}` : ''}
                    </p>
                  </div>
                </div>
                <AcoesUmp ump={u} editando={editando === u.id} aoEditar={() => setEditando(editando === u.id ? null : u.id)} />
              </div>
              {editando === u.id && <FormUmp ump={u} aoFechar={() => setEditando(null)} />}
            </Cartao>
          </li>
        ))}
      </ul>
    </div>
  )
}

function AcoesUmp({ ump, editando, aoEditar }: { ump: Ump; editando: boolean; aoEditar: () => void }) {
  const queryClient = useQueryClient()
  const [confirmar, setConfirmar] = useState(false)
  const [erro, setErro] = useState<string | null>(null)

  async function mudarStatus(status: 'ativa' | 'desativada') {
    setErro(null)
    const { error } = await supabase.from('umps').update({ status }).eq('id', ump.id)
    if (error) setErro(error.message)
    setConfirmar(false)
    await queryClient.invalidateQueries({ queryKey: ['umps'] })
  }

  const botao = 'rounded-md border border-texto/30 px-3 py-1.5 text-sm font-semibold hover:bg-fundo'
  return (
    <div className="flex flex-wrap items-center gap-2">
      {ump.status === 'ativa' ? (
        <>
          <button type="button" onClick={aoEditar} className={botao}>
            {editando ? 'Fechar' : 'Editar'}
          </button>
          {confirmar ? (
            <>
              <span className="text-sm">Desativar? O histórico fica só para leitura.</span>
              <button type="button" onClick={() => mudarStatus('desativada')} className={`${botao} text-destaque-escuro`}>
                Confirmar desativação
              </button>
              <button type="button" onClick={() => setConfirmar(false)} className={botao}>
                Cancelar
              </button>
            </>
          ) : (
            <button type="button" onClick={() => setConfirmar(true)} className={botao}>
              Desativar
            </button>
          )}
        </>
      ) : (
        <button type="button" onClick={() => mudarStatus('ativa')} className={botao}>
          Reativar
        </button>
      )}
      {erro && (
        <p role="alert" className="w-full text-sm text-destaque-escuro">
          {erro}
        </p>
      )}
    </div>
  )
}

function FormUmp({ ump, aoFechar }: { ump?: Ump; aoFechar: () => void }) {
  const queryClient = useQueryClient()
  const [logo, setLogo] = useState<Blob | null>(null)
  const [erro, setErro] = useState<string | null>(null)
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<DadosUmp, unknown, ReturnType<typeof esquemaUmp.parse>>({
    resolver: zodResolver(esquemaUmp),
    defaultValues: {
      nome: ump?.nome ?? '',
      igreja: ump?.igreja ?? '',
      codigoIbge: ump?.codigo_ibge ?? '',
      dataOrganizacao: ump?.data_organizacao ?? '',
      instagram: ump?.redes_sociais.instagram ?? '',
      site: ump?.redes_sociais.site ?? '',
    },
  })

  async function salvar(d: ReturnType<typeof esquemaUmp.parse>) {
    setErro(null)
    const linha = paraLinhaUmp(d)
    const r = ump
      ? await supabase.from('umps').update(linha).eq('id', ump.id).select('id').single()
      : await supabase.from('umps').insert(linha).select('id').single()
    if (r.error) return setErro(r.error.code === '23505' ? 'Já existe uma UMP com esse nome nessa cidade.' : r.error.message)

    if (logo) {
      try {
        const caminho = await enviarImagemPublica(`umps/${r.data.id}`, logo)
        const { error } = await supabase.from('umps').update({ logo_path: caminho }).eq('id', r.data.id)
        if (error) throw error
        await removerImagemPublica(ump?.logo_path)
      } catch (e) {
        setErro(`UMP salva, mas a logo falhou: ${e instanceof Error ? e.message : ''}`)
        await queryClient.invalidateQueries({ queryKey: ['umps'] })
        return
      }
    }
    await queryClient.invalidateQueries({ queryKey: ['umps'] })
    aoFechar()
  }

  const id = (c: string) => `${c}-${ump?.id ?? 'nova'}`
  return (
    <form onSubmit={handleSubmit(salvar)} className="mt-4 grid gap-4 sm:grid-cols-2" aria-label={ump ? `Editar ${ump.nome}` : 'Nova UMP'}>
      <div>
        <label htmlFor={id('nome')} className="block text-sm font-semibold">Nome</label>
        <input id={id('nome')} {...register('nome')} className={campo} placeholder="UMP ..." />
        {errors.nome && <p className="mt-1 text-sm text-destaque-escuro">{errors.nome.message}</p>}
      </div>
      <div>
        <label htmlFor={id('cidade')} className="block text-sm font-semibold">Cidade</label>
        <select id={id('cidade')} {...register('codigoIbge')} className={campo}>
          <option value="">Escolha…</option>
          {MUNICIPIOS.map((m) => (
            <option key={m.codigo} value={m.codigo}>
              {m.nome}
            </option>
          ))}
        </select>
        {errors.codigoIbge && <p className="mt-1 text-sm text-destaque-escuro">{errors.codigoIbge.message}</p>}
      </div>
      <div>
        <label htmlFor={id('igreja')} className="block text-sm font-semibold">Igreja</label>
        <input id={id('igreja')} {...register('igreja')} className={campo} />
      </div>
      <div>
        <label htmlFor={id('org')} className="block text-sm font-semibold">Data de organização</label>
        <input id={id('org')} type="date" {...register('dataOrganizacao')} className={campo} />
      </div>
      <div>
        <label htmlFor={id('insta')} className="block text-sm font-semibold">Instagram</label>
        <input id={id('insta')} {...register('instagram')} className={campo} placeholder="@ump..." />
        {errors.instagram && <p className="mt-1 text-sm text-destaque-escuro">{errors.instagram.message}</p>}
      </div>
      <div>
        <label htmlFor={id('site')} className="block text-sm font-semibold">Site</label>
        <input id={id('site')} {...register('site')} className={campo} placeholder="https://" />
        {errors.site && <p className="mt-1 text-sm text-destaque-escuro">{errors.site.message}</p>}
      </div>
      <div className="sm:col-span-2">
        <CampoImagem rotulo="Logo" atual={urlPublica(ump?.logo_path)} max={512} aoEscolher={setLogo} dica="Será reduzida para 512 px e convertida para WebP." />
      </div>
      {erro && (
        <p role="alert" className="text-sm text-destaque-escuro sm:col-span-2">
          {erro}
        </p>
      )}
      <div className="flex gap-3 sm:col-span-2">
        <button type="submit" disabled={isSubmitting} className="rounded-md bg-destaque px-4 py-2 font-semibold text-branco hover:bg-destaque-escuro disabled:opacity-50">
          Salvar
        </button>
        <button type="button" onClick={aoFechar} className="rounded-md px-4 py-2 font-semibold text-marinho hover:bg-fundo">
          Cancelar
        </button>
      </div>
    </form>
  )
}
