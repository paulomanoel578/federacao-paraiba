// Torna ADMIN_INICIAL_EMAIL o primeiro admin_federacao.
// Uso: npm run admin:inicial   (lê .env.local; a pessoa precisa ter entrado no app uma vez)
// Usa a chave secreta (service_role), que só existe neste script, nunca no frontend.
import { createClient } from '@supabase/supabase-js'

try {
  process.loadEnvFile('.env.local')
} catch {
  // Em produção as variáveis vêm do ambiente.
}

const url = process.env.VITE_SUPABASE_URL
const chave = process.env.SUPABASE_SECRET_KEY
const email = process.env.ADMIN_INICIAL_EMAIL

if (!url || !chave || !email) {
  console.error('Defina VITE_SUPABASE_URL, SUPABASE_SECRET_KEY e ADMIN_INICIAL_EMAIL.')
  process.exit(1)
}

const supabase = createClient(url, chave, { auth: { persistSession: false, autoRefreshToken: false } })
const { error } = await supabase.rpc('definir_admin_inicial', { p_email: email })

if (error) {
  console.error(`Falhou: ${error.message}`)
  process.exit(1)
}
console.log('Administrador inicial definido.')
