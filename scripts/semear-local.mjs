// Cria contas FICTÍCIAS para testar no Supabase local (nunca rode em produção).
// Uso: npm run semear:local   (depois de `npm run db:reset`)
//
//   admin@exemplo.test          admin_federacao
//   secretario.a@exemplo.test   secretario_ump da UMP Mandacaru
//   tesoureiro.a@exemplo.test   tesoureiro_ump da UMP Mandacaru
//   tesoureiro.b@exemplo.test   tesoureiro_ump da UMP Cabedelo
//   presidente.a@exemplo.test   presidente_ump da UMP Mandacaru
//   tesoureiro.fed@exemplo.test tesoureiro_federacao
//   socio.a@exemplo.test        socio da UMP Mandacaru, ligado ao cadastro fictício "Ana Fictícia da Silva"
//   pendente@exemplo.test       pendente (aguardando alocação)
// Senha de todas: SENHA_LOCAL abaixo.
import { createClient } from '@supabase/supabase-js'

process.loadEnvFile('.env.local')

const url = process.env.VITE_SUPABASE_URL
const secreta = process.env.SUPABASE_SECRET_KEY
const publica = process.env.VITE_SUPABASE_PUBLISHABLE_KEY

if (!url?.startsWith('http://127.0.0.1') && !url?.startsWith('http://localhost')) {
  console.error('Recusado: este script só roda contra o Supabase local.')
  process.exit(1)
}

export const SENHA_LOCAL = 'senha-local-123'
const MANDACARU = '11111111-1111-4111-8111-111111111111'
const CABEDELO = '22222222-2222-4222-8222-222222222222'

const opcoes = { auth: { persistSession: false, autoRefreshToken: false } }
const servico = createClient(url, secreta, opcoes)

async function criarUsuario(email, nome) {
  const { data, error } = await servico.auth.admin.createUser({
    email,
    password: SENHA_LOCAL,
    email_confirm: true,
    user_metadata: { full_name: nome },
  })
  if (error && !/already/i.test(error.message)) throw error
  if (data?.user) return data.user.id
  const { data: lista } = await servico.auth.admin.listUsers()
  return lista.users.find((u) => u.email === email).id
}

const ok = (r) => {
  if (r.error && !/já existe/.test(r.error.message)) throw r.error
}

await criarUsuario('admin@exemplo.test', 'Admin Fictício')
const secA = await criarUsuario('secretario.a@exemplo.test', 'Secretária Fictícia')
const tesA = await criarUsuario('tesoureiro.a@exemplo.test', 'Tesoureira Fictícia')
const tesB = await criarUsuario('tesoureiro.b@exemplo.test', 'Tesoureiro Fictício')
const presA = await criarUsuario('presidente.a@exemplo.test', 'Presidente Fictícia')
const tesFed = await criarUsuario('tesoureiro.fed@exemplo.test', 'Tesoureiro Federação Fictício')
const socioA = await criarUsuario('socio.a@exemplo.test', 'Ana Fictícia da Silva')
await criarUsuario('pendente@exemplo.test', 'Pessoa Pendente')

ok(await servico.rpc('definir_admin_inicial', { p_email: 'admin@exemplo.test' }))

// As alocações passam pela RPC real, com a sessão do admin.
const admin = createClient(url, publica, opcoes)
const login = await admin.auth.signInWithPassword({ email: 'admin@exemplo.test', password: SENHA_LOCAL })
if (login.error) throw login.error
ok(await admin.rpc('alocar_usuario', { p_perfil: secA, p_ump: MANDACARU, p_papel: 'secretario_ump' }))
ok(await admin.rpc('alocar_usuario', { p_perfil: tesA, p_ump: MANDACARU, p_papel: 'tesoureiro_ump' }))
ok(await admin.rpc('alocar_usuario', { p_perfil: tesB, p_ump: CABEDELO, p_papel: 'tesoureiro_ump' }))
ok(await admin.rpc('alocar_usuario', { p_perfil: presA, p_ump: MANDACARU, p_papel: 'presidente_ump' }))
ok(await admin.rpc('alocar_usuario', { p_perfil: tesFed, p_papel: 'tesoureiro_federacao' }))
ok(await admin.rpc('alocar_usuario', { p_perfil: socioA, p_ump: MANDACARU, p_papel: 'socio' }))

// Ligar o cadastro de sócio à conta é tarefa do admin da federação (o cliente não grava perfil_id).
const ana = await servico.from('socios').select('id').eq('ump_id', MANDACARU).eq('nome', 'Ana Fictícia da Silva').single()
if (ana.error) throw ana.error
ok(await admin.rpc('ligar_socio_conta', { p_socio_id: ana.data.id, p_perfil_id: socioA }))

console.log(`Contas fictícias prontas (senha: ${SENHA_LOCAL}).`)
