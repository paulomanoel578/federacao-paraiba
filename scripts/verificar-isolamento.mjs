// Verifica o isolamento pela API REST, como faria um cliente malicioso, com as contas
// fictícias de `npm run semear:local`. Só roda contra o Supabase local.
// Uso: npm run verificar:isolamento
import { createClient } from '@supabase/supabase-js'

process.loadEnvFile('.env.local')
const url = process.env.VITE_SUPABASE_URL
const chave = process.env.VITE_SUPABASE_PUBLISHABLE_KEY
if (!/^http:\/\/(127\.0\.0\.1|localhost)/.test(url ?? '')) {
  console.error('Recusado: só roda contra o Supabase local.')
  process.exit(1)
}

const SENHA = 'senha-local-123'
const MANDACARU = '11111111-1111-4111-8111-111111111111'
const CABEDELO = '22222222-2222-4222-8222-222222222222'
const opcoes = { auth: { persistSession: false, autoRefreshToken: false } }
let falhas = 0

async function como(email) {
  const c = createClient(url, chave, opcoes)
  if (email) {
    const r = await c.auth.signInWithPassword({ email, password: SENHA })
    if (r.error) throw new Error(`login ${email}: ${r.error.message}`)
  }
  return c
}

/** esperado: 'negado' (erro), 'vazio' (0 linhas) ou um número exato/mínimo de linhas. */
function conferir(rotulo, r, esperado) {
  const linhas = Array.isArray(r.data) ? r.data.length : r.data == null ? 0 : 1
  const ok =
    esperado === 'negado' ? !!r.error
    : esperado === 'vazio' ? !r.error && linhas === 0
    : esperado === 'negado-ou-vazio' ? !!r.error || linhas === 0
    : !r.error && linhas >= esperado
  if (!ok) falhas++
  const obtido = r.error ? `negado (${r.error.code})` : `${linhas} linha(s)`
  console.log(`${ok ? 'ok  ' : 'FALHA'} ${rotulo.padEnd(50)} ${obtido}`)
}

const anon = await como(null)
conferir('anônimo lê perfis', await anon.from('perfis').select('*'), 'negado')
conferir('anônimo lê vínculos', await anon.from('vinculos').select('*'), 'negado')
conferir('anônimo lê sócios', await anon.from('socios').select('*'), 'negado')
conferir('anônimo lê lista pública de UMPs', await anon.from('umps').select('nome'), 3)

const pend = await como('pendente@exemplo.test')
const idPend = (await pend.auth.getUser()).data.user.id
conferir('pendente lê perfis (só o próprio)', await pend.from('perfis').select('id').neq('id', idPend), 'vazio')
conferir('pendente lê vínculos', await pend.from('vinculos').select('*'), 'vazio')
conferir('pendente lê auditoria', await pend.from('auditoria').select('*'), 'vazio')
conferir('pendente lê sócios', await pend.from('socios').select('*'), 'vazio')
conferir('pendente se ativa por update direto', await pend.from('perfis').update({ status: 'ativo' }).eq('id', idPend).select(), 'negado')
conferir('pendente se aloca como admin', await pend.rpc('alocar_usuario', { p_perfil: idPend, p_papel: 'admin_federacao' }), 'negado')
conferir('pendente chama definir_admin_inicial', await pend.rpc('definir_admin_inicial', { p_email: 'pendente@exemplo.test' }), 'negado')

const tesB = await como('tesoureiro.b@exemplo.test')
const idB = (await tesB.auth.getUser()).data.user.id
conferir('tesoureiro B lê vínculos da UMP A', await tesB.from('vinculos').select('*').eq('ump_id', MANDACARU), 'vazio')
conferir('tesoureiro B lê perfis de outros', await tesB.from('perfis').select('id').neq('id', idB), 'vazio')
conferir('tesoureiro B insere vínculo direto', await tesB.from('vinculos').insert({ perfil_id: idB, papel: 'admin_federacao', inicio: '2026-01-01' }), 'negado')
conferir('tesoureiro B altera UMP A', await tesB.from('umps').update({ nome: 'X' }).eq('id', MANDACARU).select(), 'negado-ou-vazio')
conferir('tesoureiro B lê sócios da UMP A', await tesB.from('socios').select('nome').eq('ump_id', MANDACARU), 'vazio')
conferir('tesoureiro B lê sócios da própria UMP', await tesB.from('socios').select('nome'), 1)
conferir('tesoureiro B cadastra sócio', await tesB.from('socios').insert({ ump_id: CABEDELO, nome: 'Intruso', data_nascimento: '2000-01-01', admitido_em: '2026-01-01' }), 'negado')

const secA = await como('secretario.a@exemplo.test')
conferir('secretário A lê sócios da UMP B', await secA.from('socios').select('nome').eq('ump_id', CABEDELO), 'vazio')
conferir('secretário A cadastra sócio na UMP B', await secA.from('socios').insert({ ump_id: CABEDELO, nome: 'Intruso', data_nascimento: '2000-01-01', admitido_em: '2026-01-01' }), 'negado')
conferir('secretário A liga sócio a uma conta', await secA.from('socios').update({ perfil_id: idB }).eq('ump_id', MANDACARU).select(), 'negado')
conferir('secretário A chama totais da federação', await secA.rpc('totais_socios'), 'negado')

const admin = await como('admin@exemplo.test')
conferir('admin lê todos os perfis', await admin.from('perfis').select('id'), 5)
conferir('admin lê nomes de sócios', await admin.from('socios').select('nome'), 'vazio')
conferir('admin lê sócios pela auditoria', await admin.from('auditoria').select('id').eq('tabela', 'socios'), 'vazio')
conferir('admin lê totais de sócios', await admin.rpc('totais_socios'), 3)

// Tesouraria
const tesA = await como('tesoureiro.a@exemplo.test')
const ano = Number(new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Fortaleza', year: 'numeric' }).format(new Date()))
const abertos = await tesA.from('exercicios').select('id').eq('ump_id', MANDACARU).eq('ano', ano)
if (!abertos.data?.length) await tesA.rpc('abrir_exercicio', { p_ump: MANDACARU, p_ano: ano, p_saldo_inicial_centavos: 0 })
const oferta = (await tesA.from('categorias').select('id').is('ump_id', null).eq('nome', 'Ofertas').eq('tipo', 'entrada').single()).data.id
const hoje = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Fortaleza' }).format(new Date())
const lancA = await tesA.rpc('registrar_lancamento', { p_ump: MANDACARU, p_data: hoje, p_tipo: 'entrada', p_categoria_id: oferta, p_descricao: 'Oferta fictícia (verificação)', p_valor_centavos: 100, p_forma_pagamento: 'pix' })
conferir('tesoureiro A registra lançamento', lancA, 1)
conferir('anônimo lê lançamentos', await anon.from('lancamentos').select('*'), 'negado')
conferir('tesoureiro B lê lançamentos da UMP A', await tesB.from('lancamentos').select('id').eq('ump_id', MANDACARU), 'vazio')
conferir('tesoureiro B lança na UMP A', await tesB.rpc('registrar_lancamento', { p_ump: MANDACARU, p_data: hoje, p_tipo: 'entrada', p_categoria_id: oferta, p_descricao: 'Intruso', p_valor_centavos: 100, p_forma_pagamento: 'pix' }), 'negado')
conferir('tesoureiro B estorna lançamento da UMP A', await tesB.rpc('estornar_lancamento', { p_lancamento_id: lancA.data.id, p_motivo: 'intruso' }), 'negado')
conferir('tesoureiro B resumo da UMP A', await tesB.rpc('resumo_tesouraria', { p_ump: MANDACARU, p_ano: ano }), 'negado')
conferir('tesoureiro A insere lançamento direto', await tesA.from('lancamentos').insert({ ...lancA.data, id: undefined, numero: 999, codigo: '6999' }), 'negado')
conferir('tesoureiro A apaga lançamento', await tesA.from('lancamentos').delete().eq('id', lancA.data.id).select(), 'negado')
const caminhoB = `${CABEDELO}/${ano}/${lancA.data.codigo}.pdf`
const pdf = new Blob(['%PDF-1.4 fictício'], { type: 'application/pdf' })
conferir('tesoureiro A envia comprovante para a pasta da UMP B', await tesA.storage.from('comprovantes').upload(caminhoB, pdf), 'negado')
conferir('secretário A lê lançamentos', await secA.from('lancamentos').select('id'), 'vazio')
conferir('presidente A lê lançamentos', await (await como('presidente.a@exemplo.test')).from('lancamentos').select('id'), 1)
conferir('admin lê lançamentos', await admin.from('lancamentos').select('id'), 'vazio')
conferir('admin lê totais da tesouraria', await admin.rpc('totais_tesouraria', { p_ano: ano }), 3)

console.log(falhas ? `\n${falhas} falha(s).` : '\nIsolamento conferido.')
process.exit(falhas ? 1 : 0)
