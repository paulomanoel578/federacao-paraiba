import { useState, type FormEvent } from 'react'
import { Navigate } from 'react-router'

import { Cartao } from '../../components/Cartao'
import { Logo } from '../../components/Logo'
import { supabase } from '../../lib/supabase'
import { useAuth } from './sessao'
import { useTitulo } from '../../lib/titulo'

export function PaginaEntrar() {
  useTitulo('Entrar')
  const { sessao, carregando } = useAuth()
  const [erro, setErro] = useState<string | null>(null)

  if (!carregando && sessao) return <Navigate to="/app" replace />

  async function entrarComGoogle() {
    setErro(null)
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: `${window.location.origin}/app` },
    })
    if (error) setErro('Não foi possível entrar com o Google. Tente novamente.')
  }

  return (
    <div className="flex min-h-dvh items-center justify-center bg-fundo px-4 py-10">
      <Cartao className="w-full max-w-sm text-center">
        <div className="mx-auto h-24 w-fit">
          <Logo variante="emblema" className="h-full" />
        </div>
        <h1 className="mt-4 text-2xl">Entrar</h1>
        <p className="mt-2 text-sm">Use a sua conta Google. O acesso é liberado pela diretoria da federação.</p>

        <button
          type="button"
          onClick={entrarComGoogle}
          className="mt-6 w-full rounded-md bg-destaque px-4 py-3 font-semibold text-branco hover:bg-destaque-escuro"
        >
          Entrar com Google
        </button>

        {erro && (
          <p role="alert" className="mt-4 rounded-md bg-destaque-suave px-3 py-2 text-sm">
            {erro}
          </p>
        )}

        {/* Só no ambiente de desenvolvimento: removido do build de produção. */}
        {import.meta.env.DEV && <EntrarPorEmailLocal />}
      </Cartao>
    </div>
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
