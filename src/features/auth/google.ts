// Login do Google voltando para o próprio endereço do app.
//
// No fluxo padrão, o Google devolve a pessoa ao Supabase, e a tela de login mostra "<código>.supabase.co". Aqui o
// app pede ao Google só o comprovante de identidade (id_token, OpenID Connect), recebe-o em /entrar/google e o
// troca por uma sessão com `signInWithIdToken`. Sem script de terceiros e sem domínio pago.
//
// Proteções: `state` confere que a resposta é do pedido feito neste aparelho; o `nonce` vai ao Google só como hash
// e o Supabase confere o original, então um id_token copiado da URL não serve para mais ninguém.

export const ROTA_RETORNO = '/entrar/google'
const CHAVE = 'login-google'
const VALIDADE_MS = 10 * 60 * 1000

type Pedido = { state: string; nonce: string; criado: number }
type Armazem = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>

function aleatorio(): string {
  return Array.from(crypto.getRandomValues(new Uint8Array(32)), (b) => b.toString(16).padStart(2, '0')).join('')
}

async function sha256(texto: string): Promise<string> {
  const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(texto))
  return Array.from(new Uint8Array(hash), (b) => b.toString(16).padStart(2, '0')).join('')
}

/** Guarda o pedido no aparelho e monta o endereço do Google. */
export async function iniciarLogin(clientId: string, origem: string, armazem: Armazem = localStorage): Promise<string> {
  const pedido: Pedido = { state: aleatorio(), nonce: aleatorio(), criado: Date.now() }
  armazem.setItem(CHAVE, JSON.stringify(pedido))
  const url = new URL('https://accounts.google.com/o/oauth2/v2/auth')
  url.search = new URLSearchParams({
    client_id: clientId,
    redirect_uri: `${origem}${ROTA_RETORNO}`,
    response_type: 'id_token',
    scope: 'openid email profile',
    state: pedido.state,
    nonce: await sha256(pedido.nonce),
    prompt: 'select_account',
  }).toString()
  return url.toString()
}

export type Retorno = { ok: true; token: string; nonce: string } | { ok: false; motivo: 'cancelado' | 'invalido' }

/** Confere a resposta do Google (fragmento da URL) com o pedido guardado. O pedido vale uma única vez. */
export function lerRetorno(fragmento: string, armazem: Armazem = localStorage, agora = Date.now()): Retorno {
  const bruto = armazem.getItem(CHAVE)
  armazem.removeItem(CHAVE)
  const p = new URLSearchParams(fragmento.replace(/^#/, ''))
  if (p.get('error') === 'access_denied') return { ok: false, motivo: 'cancelado' }
  let pedido: Pedido | null = null
  try {
    pedido = bruto ? (JSON.parse(bruto) as Pedido) : null
  } catch {
    pedido = null
  }
  const token = p.get('id_token')
  if (!token || !pedido?.state || !pedido.nonce || p.get('state') !== pedido.state || !(agora - pedido.criado < VALIDADE_MS)) {
    return { ok: false, motivo: 'invalido' }
  }
  return { ok: true, token, nonce: pedido.nonce }
}
