import { createClient } from '@supabase/supabase-js'

import type { Database } from './database.types'

// Só a chave publicável vai para o navegador; a proteção dos dados é a RLS no banco.
// A chave secreta (service_role) nunca deve aparecer no frontend.
const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
const chave = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined

if (!url || !chave) {
  throw new Error('Defina VITE_SUPABASE_URL e VITE_SUPABASE_PUBLISHABLE_KEY em .env.local (veja .env.example).')
}

export const supabase = createClient<Database>(url, chave, {
  auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
})
