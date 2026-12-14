import { useQueryClient } from '@tanstack/react-query'
import { useEffect, useState, type ReactNode } from 'react'

import { supabase } from '../../lib/supabase'
import { AuthContext, type EstadoAuth } from './sessao'

export function AuthProvider({ children }: { children: ReactNode }) {
  const [estado, setEstado] = useState<EstadoAuth>({ sessao: null, carregando: true })
  const queryClient = useQueryClient()

  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange((evento, sessao) => {
      setEstado({ sessao, carregando: false })
      // Ao trocar de usuário, nada do anterior pode ficar em cache.
      if (evento === 'SIGNED_OUT' || evento === 'SIGNED_IN') queryClient.clear()
    })
    return () => data.subscription.unsubscribe()
  }, [queryClient])

  return <AuthContext value={estado}>{children}</AuthContext>
}
