import type { Session } from '@supabase/supabase-js'
import { createContext, useContext } from 'react'

import { supabase } from '../../lib/supabase'

export type EstadoAuth = { sessao: Session | null; carregando: boolean }

export const AuthContext = createContext<EstadoAuth>({ sessao: null, carregando: true })

export function useAuth() {
  return useContext(AuthContext)
}

export async function sair() {
  await supabase.auth.signOut()
}
