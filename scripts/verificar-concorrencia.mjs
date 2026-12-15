// Critério de aceite: lançamentos simultâneos nunca recebem o mesmo número.
// Dispara 20 registrar_lancamento ao mesmo tempo, por 20 sessões diferentes do tesoureiro fictício,
// e confere que os números são consecutivos e sem repetição. Só roda contra o Supabase local.
// Uso: npm run verificar:concorrencia   (depois de `npm run semear:local`)
import { createClient } from '@supabase/supabase-js'

process.loadEnvFile('.env.local')
const url = process.env.VITE_SUPABASE_URL
const chave = process.env.VITE_SUPABASE_PUBLISHABLE_KEY
if (!/^http:\/\/(127\.0\.0\.1|localhost)/.test(url ?? '')) {
  console.error('Recusado: só roda contra o Supabase local.')
  process.exit(1)
}

const MANDACARU = '11111111-1111-4111-8111-111111111111'
const N = 20
const opcoes = { auth: { persistSession: false, autoRefreshToken: false } }
const hoje = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Fortaleza' }).format(new Date())
const ano = Number(hoje.slice(0, 4))

async function sessao() {
  const c = createClient(url, chave, opcoes)
  const r = await c.auth.signInWithPassword({ email: 'tesoureiro.a@exemplo.test', password: 'senha-local-123' })
  if (r.error) throw new Error(`login: ${r.error.message}`)
  return c
}

const clientes = await Promise.all(Array.from({ length: N }, sessao))
const tes = clientes[0]
const ex = await tes.from('exercicios').select('id').eq('ump_id', MANDACARU).eq('ano', ano)
if (!ex.data?.length) {
  const r = await tes.rpc('abrir_exercicio', { p_ump: MANDACARU, p_ano: ano, p_saldo_inicial_centavos: 0 })
  if (r.error) throw r.error
}
const categoria = (await tes.from('categorias').select('id').is('ump_id', null).eq('nome', 'Ofertas').eq('tipo', 'entrada').single()).data.id

const resultados = await Promise.all(
  clientes.map((c, i) =>
    c.rpc('registrar_lancamento', {
      p_ump: MANDACARU,
      p_data: hoje,
      p_tipo: 'entrada',
      p_categoria_id: categoria,
      p_descricao: `Concorrência fictícia ${i + 1}`,
      p_valor_centavos: 100 + i,
      p_forma_pagamento: 'pix',
    }),
  ),
)

const erros = resultados.filter((r) => r.error)
const numeros = resultados.filter((r) => !r.error).map((r) => r.data.numero).sort((a, b) => a - b)
const unicos = new Set(numeros)
const consecutivos = numeros.every((n, i) => i === 0 || n === numeros[i - 1] + 1)
console.log(`códigos: ${resultados.filter((r) => !r.error).map((r) => r.data.codigo).sort().join(' ')}`)
const ok = erros.length === 0 && numeros.length === N && unicos.size === N && consecutivos
if (erros.length) console.log(`erros: ${erros.map((r) => r.error.message).join('; ')}`)
console.log(ok ? `\n${N} lançamentos simultâneos, ${N} números distintos e consecutivos.` : '\nFALHA na numeração.')
process.exit(ok ? 0 : 1)
