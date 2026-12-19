import { zodResolver } from '@hookform/resolvers/zod'
import { useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { useForm } from 'react-hook-form'

import { Cartao } from '../../components/Cartao'
import { supabase } from '../../lib/supabase'
import { mensagemErro } from '../tesouraria/tesouraria'
import { esquemaSite, useConfigSite, type DadosSite, type SiteValidado } from './site'

const campo = 'mt-1 w-full rounded-md border border-texto/30 px-3 py-2'

/** Admin: texto "Sobre", e-mail e Instagram do site público. */
export function EditarSite() {
  const site = useConfigSite()
  if (site.isPending) return <p aria-live="polite">Carregando…</p>
  if (!site.data) return <p role="alert">Não foi possível carregar a configuração do site.</p>
  return <Formulario atual={site.data} />
}

function Formulario({ atual }: { atual: { id: string; sobre: string; email_contato: string | null; instagram: string | null } }) {
  const cliente = useQueryClient()
  const [mensagem, setMensagem] = useState<{ ok: boolean; texto: string } | null>(null)
  const form = useForm<DadosSite, unknown, SiteValidado>({
    resolver: zodResolver(esquemaSite),
    defaultValues: { sobre: atual.sobre, emailContato: atual.email_contato ?? '', instagram: atual.instagram ?? '' },
  })
  const erros = form.formState.errors

  async function salvar(d: SiteValidado) {
    setMensagem(null)
    const { data, error } = await supabase
      .from('config_site')
      .update({ sobre: d.sobre, email_contato: d.emailContato || null, instagram: d.instagram || null })
      .eq('id', atual.id)
      .select('id')
    if (error) return setMensagem({ ok: false, texto: mensagemErro(error) })
    if (!data?.length) return setMensagem({ ok: false, texto: 'Você não tem permissão para esta ação.' })
    await cliente.invalidateQueries({ queryKey: ['config_site'] })
    setMensagem({ ok: true, texto: 'Site atualizado.' })
  }

  return (
    <div className="space-y-6">
      <h1 className="text-2xl">Site público</h1>
      <Cartao>
        <form onSubmit={form.handleSubmit(salvar)} aria-label="Site público" className="space-y-4" noValidate>
          <label className="block">
            <span className="font-semibold">Sobre a Federação</span>
            <textarea rows={8} className={campo} aria-describedby="ajuda-sobre" {...form.register('sobre')} />
          </label>
          <p id="ajuda-sobre" className="text-sm text-texto/80">
            Separe os parágrafos com uma linha em branco. O primeiro parágrafo aparece também na página inicial.
          </p>
          {erros.sobre && <p className="text-sm text-destaque-escuro">{erros.sobre.message}</p>}
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block">
              <span className="font-semibold">E-mail de contato</span>
              <input type="email" className={campo} {...form.register('emailContato')} />
              {erros.emailContato && <span className="text-sm text-destaque-escuro">{erros.emailContato.message}</span>}
            </label>
            <label className="block">
              <span className="font-semibold">Instagram da federação</span>
              <input className={campo} placeholder="@usuario" {...form.register('instagram')} />
              {erros.instagram && <span className="text-sm text-destaque-escuro">{erros.instagram.message}</span>}
            </label>
          </div>
          {mensagem && (
            <p role={mensagem.ok ? 'status' : 'alert'} className={mensagem.ok ? 'text-marinho' : 'text-destaque-escuro'}>
              {mensagem.texto}
            </p>
          )}
          <button
            type="submit"
            disabled={form.formState.isSubmitting}
            className="rounded-md bg-destaque px-4 py-2 font-semibold text-branco hover:bg-destaque-escuro disabled:opacity-50"
          >
            Salvar
          </button>
        </form>
      </Cartao>
    </div>
  )
}
