import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { useForm, useWatch } from 'react-hook-form'

import { Cartao } from '../../components/Cartao'
import { formatarData, formatarDataISO, hojeISO } from '../../lib/datas'
import { supabase } from '../../lib/supabase'
import { ehPapelFederacao, PAPEIS, ROTULO_PAPEL, vinculoVigente } from '../auth/papeis'
import { usePerfil } from '../auth/usePerfil'
import { esquemaAlocacao, paraRpc, type DadosAlocacao } from './esquemaAlocacao'

function useDadosAdmin() {
  return useQuery({
    queryKey: ['admin', 'usuarios'],
    queryFn: async () => {
      const [pendentes, umps, vinculos] = await Promise.all([
        supabase.from('perfis').select('id, nome, email, criado_em').eq('status', 'pendente').order('criado_em'),
        supabase.from('umps').select('id, nome, cidade').eq('status', 'ativa').order('nome'),
        supabase
          .from('vinculos')
          .select('id, papel, ump_id, inicio, fim, encerrado_em, perfil_id, umps(nome), perfis!vinculos_perfil_id_fkey(nome, email)')
          .is('encerrado_em', null)
          .order('criado_em', { ascending: false }),
      ])
      for (const r of [pendentes, umps, vinculos]) if (r.error) throw r.error
      const hoje = hojeISO()
      return {
        pendentes: pendentes.data ?? [],
        umps: umps.data ?? [],
        vinculos: (vinculos.data ?? []).filter((v) => vinculoVigente(v, hoje)),
      }
    },
  })
}

function mensagemErro(e: unknown) {
  return e instanceof Error ? e.message : 'Erro inesperado.'
}

export function PainelUsuarios() {
  const { data: eu } = usePerfil()
  const dados = useDadosAdmin()
  const queryClient = useQueryClient()
  const atualizar = () => queryClient.invalidateQueries({ queryKey: ['admin'] })

  const recusar = useMutation({
    mutationFn: async (perfil: string) => {
      const { error } = await supabase.rpc('recusar_usuario', { p_perfil: perfil })
      if (error) throw error
    },
    onSuccess: atualizar,
  })
  const encerrar = useMutation({
    mutationFn: async (vinculo: string) => {
      const { error } = await supabase.rpc('encerrar_vinculo', { p_vinculo: vinculo })
      if (error) throw error
    },
    onSuccess: atualizar,
  })

  // Aviso de interface; quem decide é o banco.
  if (eu && !eu.ehAdmin) return <p role="alert">Acesso restrito ao administrador da federação.</p>
  if (dados.isPending) return <p aria-live="polite">Carregando…</p>
  if (dados.isError) return <p role="alert">Não foi possível carregar: {mensagemErro(dados.error)}</p>

  const { pendentes, umps, vinculos } = dados.data
  const erroAcao = recusar.error ?? encerrar.error

  return (
    <div className="space-y-6">
      <h1 className="text-2xl">Usuários e papéis</h1>
      {erroAcao && (
        <p role="alert" className="rounded-md bg-destaque-suave px-3 py-2 text-sm">
          {mensagemErro(erroAcao)}
        </p>
      )}

      <Cartao>
        <h2 className="text-lg">Aguardando liberação ({pendentes.length})</h2>
        {pendentes.length === 0 && <p className="mt-2 text-texto/80">Ninguém aguardando.</p>}
        <ul className="mt-3 space-y-4">
          {pendentes.map((p) => (
            <li key={p.id} className="rounded-cartao border border-texto/10 p-4">
              <p className="font-semibold">{p.nome || '(sem nome)'}</p>
              <p className="text-sm text-texto/80">{p.email}</p>
              <p className="text-xs text-texto/80">Entrou em {formatarData(p.criado_em)}</p>
              <FormAlocacao perfilId={p.id} umps={umps} aoConcluir={atualizar} />
              <button
                type="button"
                onClick={() => recusar.mutate(p.id)}
                disabled={recusar.isPending}
                className="mt-2 text-sm font-semibold text-destaque-escuro underline"
              >
                Recusar acesso
              </button>
            </li>
          ))}
        </ul>
      </Cartao>

      <Cartao>
        <h2 className="text-lg">Vínculos vigentes ({vinculos.length})</h2>
        <ul className="mt-3 divide-y divide-texto/10">
          {vinculos.map((v) => (
            <li key={v.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
              <div>
                <p className="font-semibold">{v.perfis?.nome || v.perfis?.email}</p>
                <p className="text-sm">
                  {ROTULO_PAPEL[v.papel]} · {v.umps?.nome ?? 'Federação'} · desde {formatarDataISO(v.inicio)}
                  {v.fim ? ` até ${formatarDataISO(v.fim)}` : ''}
                </p>
              </div>
              {v.perfil_id !== eu?.id && (
                <button
                  type="button"
                  onClick={() => encerrar.mutate(v.id)}
                  disabled={encerrar.isPending}
                  className="rounded-md border border-texto/30 px-3 py-1.5 text-sm font-semibold hover:bg-fundo"
                >
                  Encerrar
                </button>
              )}
            </li>
          ))}
        </ul>
      </Cartao>
    </div>
  )
}

type PropsForm = {
  perfilId: string
  umps: { id: string; nome: string; cidade: string }[]
  aoConcluir: () => void
}

function FormAlocacao({ perfilId, umps, aoConcluir }: PropsForm) {
  const [erro, setErro] = useState<string | null>(null)
  const {
    register,
    handleSubmit,
    control,
    formState: { errors, isSubmitting },
  } = useForm<DadosAlocacao>({
    resolver: zodResolver(esquemaAlocacao),
    defaultValues: { papel: 'socio', umpId: '', inicio: hojeISO(), fim: '' },
  })
  const papel = useWatch({ control, name: 'papel' })
  const id = (campo: string) => `${campo}-${perfilId}`

  async function enviar(d: DadosAlocacao) {
    setErro(null)
    const { error } = await supabase.rpc('alocar_usuario', paraRpc(perfilId, d))
    if (error) setErro(error.message)
    else aoConcluir()
  }

  return (
    <form onSubmit={handleSubmit(enviar)} className="mt-3 grid gap-3 sm:grid-cols-2" aria-label="Atribuir papel">
      <div>
        <label htmlFor={id('papel')} className="block text-sm font-semibold">Papel</label>
        <select id={id('papel')} {...register('papel')} className="mt-1 w-full rounded-md border border-texto/30 px-3 py-2">
          {PAPEIS.map((p) => (
            <option key={p} value={p}>
              {ROTULO_PAPEL[p]}
            </option>
          ))}
        </select>
      </div>
      {!ehPapelFederacao(papel) && (
        <div>
          <label htmlFor={id('ump')} className="block text-sm font-semibold">UMP</label>
          <select id={id('ump')} {...register('umpId')} className="mt-1 w-full rounded-md border border-texto/30 px-3 py-2">
            <option value="">Escolha…</option>
            {umps.map((u) => (
              <option key={u.id} value={u.id}>
                {u.nome} ({u.cidade})
              </option>
            ))}
          </select>
          {errors.umpId && <p className="mt-1 text-sm text-destaque-escuro">{errors.umpId.message}</p>}
        </div>
      )}
      <div>
        <label htmlFor={id('inicio')} className="block text-sm font-semibold">Início</label>
        <input id={id('inicio')} type="date" {...register('inicio')} className="mt-1 w-full rounded-md border border-texto/30 px-3 py-2" />
        {errors.inicio && <p className="mt-1 text-sm text-destaque-escuro">{errors.inicio.message}</p>}
      </div>
      <div>
        <label htmlFor={id('fim')} className="block text-sm font-semibold">Fim da gestão (opcional)</label>
        <input id={id('fim')} type="date" {...register('fim')} className="mt-1 w-full rounded-md border border-texto/30 px-3 py-2" />
        {errors.fim && <p className="mt-1 text-sm text-destaque-escuro">{errors.fim.message}</p>}
      </div>
      {erro && (
        <p role="alert" className="text-sm text-destaque-escuro sm:col-span-2">
          {erro}
        </p>
      )}
      <div className="sm:col-span-2">
        <button
          type="submit"
          disabled={isSubmitting}
          className="rounded-md bg-destaque px-4 py-2 font-semibold text-branco hover:bg-destaque-escuro disabled:opacity-50"
        >
          Atribuir papel
        </button>
      </div>
    </form>
  )
}
