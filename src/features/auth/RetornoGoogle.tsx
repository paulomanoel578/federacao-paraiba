import { useEffect } from 'react'
import { useNavigate } from 'react-router'

import { supabase } from '../../lib/supabase'
import { useTitulo } from '../../lib/titulo'
import { lerRetorno } from './google'

type Falha = 'cancelado' | 'invalido' | 'falhou'
let emAndamento: Promise<Falha | null> | null = null

/** Uma única troca por carregamento da página (o pedido só pode ser lido uma vez). */
function concluir(): Promise<Falha | null> {
  emAndamento ??= (async () => {
    const r = lerRetorno(window.location.hash)
    // O comprovante sai da barra de endereço e do histórico antes de qualquer outra coisa.
    window.history.replaceState(window.history.state, '', window.location.pathname)
    if (!r.ok) return r.motivo
    const { error } = await supabase.auth.signInWithIdToken({ provider: 'google', token: r.token, nonce: r.nonce })
    return error ? 'falhou' : null
  })()
  return emAndamento
}

export function RetornoGoogle() {
  useTitulo('Entrando')
  const navigate = useNavigate()
  useEffect(() => {
    let ativo = true
    concluir()
      .catch((): Falha => 'falhou')
      .then((falha) => {
        emAndamento = null
        if (ativo) void navigate(falha ? '/entrar' : '/app', { replace: true, state: falha ? { falha } : null })
      })
    return () => {
      ativo = false
    }
  }, [navigate])

  return (
    <div className="flex min-h-dvh items-center justify-center bg-noite px-4 text-branco">
      <p aria-live="polite" className="text-lg">Entrando…</p>
    </div>
  )
}
