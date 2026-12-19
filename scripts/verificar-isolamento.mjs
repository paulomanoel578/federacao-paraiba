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
conferir('admin lê todos os perfis', await admin.from('perfis').select('id'), 7)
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

// Contribuições e per capita
const competencia = `${hoje.slice(0, 7)}-01`
await tesA.rpc('definir_contribuicao', { p_ump: MANDACARU, p_modalidade: 'mensal', p_valor_centavos: 1000, p_inclui_cooperadores: true, p_vigente_desde: competencia })
conferir('tesoureiro A gera cobranças', await tesA.rpc('gerar_cobrancas', { p_ump: MANDACARU, p_competencia: competencia }), 1)
conferir('tesoureiro A lê cobranças da própria UMP', await tesA.from('cobrancas').select('id').eq('ump_id', MANDACARU), 1)
conferir('anônimo lê cobranças', await anon.from('cobrancas').select('*'), 'negado')
conferir('anônimo lê per capita', await anon.from('per_capita').select('*'), 'negado')
conferir('pendente lê per capita', await pend.from('per_capita').select('*'), 'vazio')
conferir('tesoureiro B lê cobranças da UMP A', await tesB.from('cobrancas').select('id').eq('ump_id', MANDACARU), 'vazio')
conferir('tesoureiro B lê configuração da UMP A', await tesB.from('config_contribuicao').select('id').eq('ump_id', MANDACARU), 'vazio')
conferir('tesoureiro B gera cobranças na UMP A', await tesB.rpc('gerar_cobrancas', { p_ump: MANDACARU, p_competencia: competencia }), 'negado')
conferir('tesoureiro B define contribuição da UMP A', await tesB.rpc('definir_contribuicao', { p_ump: MANDACARU, p_modalidade: 'mensal', p_valor_centavos: 1 }), 'negado')
const cobA = (await tesA.from('cobrancas').select('id').eq('ump_id', MANDACARU).limit(1)).data?.[0]
conferir('tesoureiro B dá baixa em cobrança da UMP A', await tesB.rpc('baixar_cobranca', { p_cobranca_id: cobA?.id, p_data: hoje, p_forma_pagamento: 'pix' }), 'negado')
conferir('tesoureiro A insere cobrança direto', await tesA.from('cobrancas').insert({ ump_id: MANDACARU, socio_id: cobA?.id, competencia, modalidade: 'mensal', valor_centavos: 1 }), 'negado')
conferir('tesoureiro A altera cobrança direto', await tesA.from('cobrancas').update({ status: 'isenta' }).eq('ump_id', MANDACARU).select(), 'negado')
conferir('secretário A lê cobranças', await secA.from('cobrancas').select('id'), 'vazio')
conferir('admin lê cobranças', await admin.from('cobrancas').select('id'), 'vazio')
conferir('tesoureiro A define o per capita', await tesA.rpc('definir_per_capita', { p_ano: ano + 1, p_valor_centavos: 1, p_data_corte: hoje, p_prazo: hoje }), 'negado')
conferir('admin define o per capita', await admin.rpc('definir_per_capita', { p_ano: ano + 1, p_valor_centavos: 1, p_data_corte: hoje, p_prazo: hoje }), 'negado')
conferir('tesoureiro B lê repasses da UMP A', await tesB.from('repasses').select('id').eq('ump_id', MANDACARU), 'vazio')
const socio = await como('socio.a@exemplo.test')
conferir('sócio lê cobranças de outros sócios', await socio.from('cobrancas').select('id, socios!inner(perfil_id)').neq('socios.perfil_id', (await socio.auth.getUser()).data.user.id), 'vazio')
conferir('sócio lê a configuração', await socio.from('config_contribuicao').select('id'), 'vazio')
conferir('sócio lê repasses', await socio.from('repasses').select('id'), 'vazio')

// Programações
const progInterna = crypto.randomUUID()
conferir('secretário A cria programação interna', await secA.from('programacoes').insert({ id: progInterna, ump_id: MANDACARU, titulo: 'Interna fictícia (verificação)', inicio: new Date().toISOString(), visibilidade: 'interna' }).select(), 1)
const caminhoProg = `${MANDACARU}/${progInterna}.webp`
conferir('secretário A envia a imagem', await secA.storage.from('programacoes').upload(caminhoProg, new Blob(['RIFF....WEBP'], { type: 'image/webp' }), { upsert: true }), 1)
conferir('secretário A liga a imagem', await secA.from('programacoes').update({ imagem_path: caminhoProg }).eq('id', progInterna).select(), 1)
conferir('sócio A assina a imagem da interna', await socio.storage.from('programacoes').createSignedUrl(caminhoProg, 60), 1)
conferir('anônimo lê programação interna', await anon.from('programacoes').select('id').eq('id', progInterna), 'vazio')
conferir('anônimo assina a imagem da interna', await anon.storage.from('programacoes').createSignedUrl(caminhoProg, 60), 'negado')
conferir('pendente lê programação interna', await pend.from('programacoes').select('id').eq('id', progInterna), 'vazio')
conferir('tesoureiro B lê programação interna da UMP A', await tesB.from('programacoes').select('id').eq('id', progInterna), 'vazio')
conferir('tesoureiro B assina a imagem da interna A', await tesB.storage.from('programacoes').createSignedUrl(caminhoProg, 60), 'negado')
conferir('tesoureiro B cria programação na UMP A', await tesB.from('programacoes').insert({ ump_id: MANDACARU, titulo: 'Intrusa', inicio: new Date().toISOString() }), 'negado')
conferir('tesoureiro B altera programação da UMP A', await tesB.from('programacoes').update({ titulo: 'X' }).eq('id', progInterna).select(), 'negado-ou-vazio')
conferir('secretário A cria programação da federação', await secA.from('programacoes').insert({ ump_id: null, titulo: 'Intrusa', inicio: new Date().toISOString() }), 'negado')
conferir('sócio A lê a interna da própria UMP', await socio.from('programacoes').select('id').eq('id', progInterna), 1)
conferir('admin lê programação interna de UMP', await admin.from('programacoes').select('id').eq('id', progInterna), 'vazio')
conferir('tesoureiro B lista contas de sócio da UMP A', await tesB.rpc('contas_de_socio', { p_ump: MANDACARU }), 'negado')

// Documentos e envios
const docInterno = crypto.randomUUID()
conferir('admin envia arquivo interno', await admin.storage.from('documentos').upload(`${docInterno}.pdf`, new Blob(['%PDF-1.4 ficticio'], { type: 'application/pdf' })), 1)
conferir('admin publica documento interno', await admin.from('documentos').insert({ id: docInterno, titulo: 'Interno (verificação)', categoria: 'Modelos', tipo: 'arquivo', path: `${docInterno}.pdf`, publico: false }).select(), 1)
conferir('anônimo lê documento interno', await anon.from('documentos').select('id').eq('id', docInterno), 'vazio')
conferir('anônimo assina arquivo interno', await anon.storage.from('documentos').createSignedUrl(`${docInterno}.pdf`, 60), 'negado')
conferir('pendente lê documento interno', await pend.from('documentos').select('id').eq('id', docInterno), 'vazio')
conferir('sócio A assina arquivo interno', await socio.storage.from('documentos').createSignedUrl(`${docInterno}.pdf`, 60), 1)
conferir('secretário A publica documento', await secA.from('documentos').insert({ titulo: 'Intruso', categoria: 'X', tipo: 'link', url: 'https://x.test' }), 'negado')
conferir('secretário A envia arquivo à biblioteca', await secA.storage.from('documentos').upload(`${crypto.randomUUID()}.pdf`, new Blob(['%PDF-1.4'], { type: 'application/pdf' })), 'negado')

const envioA = crypto.randomUUID()
const caminhoEnvio = `${MANDACARU}/${envioA}.pdf`
conferir('secretário A envia arquivo', await secA.storage.from('envios').upload(caminhoEnvio, new Blob(['%PDF-1.4 relatorio'], { type: 'application/pdf' })), 1)
conferir('secretário A registra envio', await secA.rpc('registrar_envio', { p_envio_id: envioA, p_ump: MANDACARU, p_tipo: 'oficio', p_titulo: 'Ofício (verificação)', p_ano: null, p_path: caminhoEnvio }), 1)
conferir('tesoureiro B lê envio da UMP A', await tesB.from('envios').select('id').eq('id', envioA), 'vazio')
conferir('tesoureiro B assina arquivo de envio A', await tesB.storage.from('envios').createSignedUrl(caminhoEnvio, 60), 'negado')
conferir('tesoureiro B envia em nome da UMP A', await tesB.storage.from('envios').upload(`${MANDACARU}/${crypto.randomUUID()}.pdf`, new Blob(['%PDF-1.4'], { type: 'application/pdf' })), 'negado')
conferir('secretário A substitui o arquivo enviado', await secA.storage.from('envios').upload(caminhoEnvio, new Blob(['%PDF-1.4 outro'], { type: 'application/pdf' }), { upsert: true }), 'negado')
conferir('sócio A lê envios', await socio.from('envios').select('id').eq('id', envioA), 'vazio')
conferir('anônimo lê envios', await anon.from('envios').select('id'), 'negado-ou-vazio')
conferir('secretário A marca o próprio envio como recebido', await secA.rpc('responder_envio', { p_envio_id: envioA, p_status: 'recebido' }), 'negado')
conferir('admin lê o envio', await admin.from('envios').select('id').eq('id', envioA), 1)
conferir('admin assina o arquivo do envio', await admin.storage.from('envios').createSignedUrl(caminhoEnvio, 60), 1)

// Fila de e-mails
conferir('admin lê a situação da fila', await admin.from('email_outbox').select('id, status'), 1)
conferir('admin lê os dados dos avisos', await admin.from('email_outbox').select('dados'), 'negado')
conferir('secretário A lê a fila', await secA.from('email_outbox').select('id'), 'vazio')
conferir('anônimo lê a fila', await anon.from('email_outbox').select('id'), 'negado')
conferir('secretário A reserva e-mails', await secA.rpc('reservar_emails', { p_limite: 5 }), 'negado')
conferir('admin reserva e-mails', await admin.rpc('reservar_emails', { p_limite: 5 }), 'negado')
conferir('secretário A conclui e-mail', await secA.rpc('concluir_email', { p_id: crypto.randomUUID(), p_resultado: 'enviado' }), 'negado')

// Backup
conferir('anônimo chama ddl_politicas_storage', await anon.rpc('ddl_politicas_storage'), 'negado')
conferir('admin chama ddl_politicas_storage', await admin.rpc('ddl_politicas_storage'), 'negado')

console.log(falhas ? `\n${falhas} falha(s).` : '\nIsolamento conferido.')
process.exit(falhas ? 1 : 0)
