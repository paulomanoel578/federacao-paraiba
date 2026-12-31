import { useState, type FormEvent } from 'react'
import { Link, Navigate, useLocation } from 'react-router'

import { Logo } from '../../components/Logo'
import { supabase } from '../../lib/supabase'
import { useTitulo } from '../../lib/titulo'
import { iniciarLogin } from './google'
import { useAuth } from './sessao'

/** Preenchido: a volta do Google é no próprio site (ver google.ts). Vazio: fluxo pelo endereço do Supabase. */
const CLIENTE_GOOGLE = import.meta.env.VITE_GOOGLE_CLIENT_ID as string | undefined

const FALHAS: Record<string, string> = {
  cancelado: 'Você saiu da tela do Google antes de concluir. Toque no botão para tentar de novo.',
  invalido: 'O pedido de entrada venceu ou foi aberto em outro navegador. Toque no botão para tentar de novo.',
  falhou: 'Não foi possível entrar com o Google. Confira a conexão e tente de novo.',
}

export function PaginaEntrar() {
  useTitulo('Entrar')
  const { sessao, carregando } = useAuth()
  const falha = (useLocation().state as { falha?: string } | null)?.falha
  const [erro, setErro] = useState<string | null>(falha ? (FALHAS[falha] ?? null) : null)
  const [abrindo, setAbrindo] = useState(false)

  if (!carregando && sessao) return <Navigate to="/app" replace />

  async function entrarComGoogle() {
    setErro(null)
    setAbrindo(true)
    try {
      if (CLIENTE_GOOGLE) {
        window.location.assign(await iniciarLogin(CLIENTE_GOOGLE, window.location.origin))
        return
      }
      const { error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: { redirectTo: `${window.location.origin}/app` },
      })
      if (error) throw error
    } catch {
      setErro(FALHAS.falhou)
      setAbrindo(false)
    }
  }

  return (
    <main className="relative flex min-h-dvh items-center justify-center overflow-hidden bg-noite px-4 py-10">
      <img
        src="/marca/mapa-paraiba-escuro.svg"
        alt=""
        className="pointer-events-none absolute top-1/2 left-1/2 w-[70rem] max-w-none -translate-x-1/2 -translate-y-1/2 opacity-50"
      />
      <div className="relative w-full max-w-sm">
        <div className="rounded-cartao bg-branco p-8 text-center shadow-cartao">
          <div className="mx-auto h-24 w-fit">
            <Logo variante="emblema" className="h-full" />
          </div>
          <h1 className="mt-5 text-3xl">Entrar</h1>
          <p className="mt-2">Use a sua conta Google. O primeiro acesso é liberado pela diretoria da federação.</p>

          <button
            type="button"
            onClick={entrarComGoogle}
            disabled={abrindo}
            className="mt-6 flex w-full items-center justify-center gap-3 rounded-md border border-texto/40 bg-branco px-4 py-3 font-semibold text-texto transition-colors hover:border-marinho hover:bg-fundo disabled:opacity-70"
          >
            <img src="/marca/google.svg" alt="" width={20} height={20} />
            {abrindo ? 'Abrindo o Google…' : 'Entrar com Google'}
          </button>

          {erro && (
            <p role="alert" className="mt-4 rounded-md bg-destaque-suave px-3 py-2 text-sm">
              {erro}
            </p>
          )}

          {/* Só no ambiente de desenvolvimento: removido do build de produção. */}
          {import.meta.env.DEV && <EntrarPorEmailLocal />}
        </div>
        <p className="mt-6 text-center">
          <Link to="/" className="font-semibold text-branco">Voltar ao site</Link>
        </p>
      </div>
    </main>
  )
}

function EntrarPorEmailLocal() {
  const [modo, setModo] = useState<'entrar' | 'criar'>('entrar')
  const [erro, setErro] = useState<string | null>(null)

  async function enviar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setErro(null)
    const dados = new FormData(e.currentTarget)
    const email = String(dados.get('email'))
    const password = String(dados.get('senha'))
    const { error } =
      modo === 'entrar'
        ? await supabase.auth.signInWithPassword({ email, password })
        : await supabase.auth.signUp({ email, password })
    if (error) setErro(error.message)
  }

  return (
    <form onSubmit={enviar} className="mt-8 border-t border-texto/15 pt-6 text-left" aria-label="Entrar por e-mail (desenvolvimento)">
      <p className="text-xs font-semibold tracking-wide text-texto/80 uppercase">Desenvolvimento local</p>
      <label className="mt-3 block text-sm font-semibold" htmlFor="email-local">
        E-mail
      </label>
      <input id="email-local" name="email" type="email" required className="mt-1 w-full rounded-md border border-texto/30 px-3 py-2" />
      <label className="mt-3 block text-sm font-semibold" htmlFor="senha-local">
        Senha
      </label>
      <input id="senha-local" name="senha" type="password" required minLength={6} className="mt-1 w-full rounded-md border border-texto/30 px-3 py-2" />
      {erro && (
        <p role="alert" className="mt-3 text-sm text-destaque-escuro">
          {erro}
        </p>
      )}
      <button type="submit" className="mt-4 w-full rounded-md border-2 border-marinho px-4 py-2 font-semibold text-marinho hover:bg-marinho hover:text-branco">
        {modo === 'entrar' ? 'Entrar por e-mail' : 'Criar conta de teste'}
      </button>
      <button
        type="button"
        onClick={() => setModo(modo === 'entrar' ? 'criar' : 'entrar')}
        className="mt-2 w-full text-sm text-primaria underline"
      >
        {modo === 'entrar' ? 'Criar conta de teste' : 'Já tenho conta de teste'}
      </button>
    </form>
  )
}
