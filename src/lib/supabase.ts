import { createClient } from '@supabase/supabase-js'

import { ROTA_RETORNO } from '../features/auth/google'
import type { Database } from './database.types'

// Só a chave publicável vai para o navegador; a proteção dos dados é a RLS no banco.
// A chave secreta (service_role) nunca deve aparecer no frontend.
const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
const chave = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined

if (!url || !chave) {
  throw new Error('Defina VITE_SUPABASE_URL e VITE_SUPABASE_PUBLISHABLE_KEY em .env.local (veja .env.example).')
}

export const supabase = createClient<Database>(url, chave, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    // PKCE: o fluxo por redirecionamento devolve um código de uso único, e não os tokens da sessão na URL.
    flowType: 'pkce',
    // A volta do Google em ROTA_RETORNO é tratada por RetornoGoogle, não pelo cliente do Supabase.
    detectSessionInUrl: (u, p) =>
      u.pathname !== ROTA_RETORNO && Boolean(p.access_token || p.error || p.error_description || p.error_code),
  },
})
