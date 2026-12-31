import { iniciarLogin, lerRetorno } from './google'

function memoria() {
  const m = new Map<string, string>()
  return {
    getItem: (k: string) => m.get(k) ?? null,
    setItem: (k: string, v: string) => void m.set(k, v),
    removeItem: (k: string) => void m.delete(k),
  }
}

async function pedir() {
  const armazem = memoria()
  const url = new URL(await iniciarLogin('cliente-ficticio', 'https://app.exemplo.test', armazem))
  return { armazem, url, state: url.searchParams.get('state')! }
}

describe('login com Google no endereço do app', () => {
  it('volta para o próprio app e pede só o id_token', async () => {
    const { url } = await pedir()
    expect(url.origin).toBe('https://accounts.google.com')
    expect(url.searchParams.get('redirect_uri')).toBe('https://app.exemplo.test/entrar/google')
    expect(url.searchParams.get('response_type')).toBe('id_token')
    expect(url.searchParams.get('scope')).toBe('openid email profile')
  })

  it('manda ao Google o hash do nonce e devolve o original para o Supabase conferir', async () => {
    const { armazem, url, state } = await pedir()
    const r = lerRetorno(`#id_token=abc&state=${state}`, armazem)
    if (!r.ok) throw new Error('deveria aceitar')
    expect(r.token).toBe('abc')
    const hash = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(r.nonce)))
    expect(Array.from(hash, (b) => b.toString(16).padStart(2, '0')).join('')).toBe(url.searchParams.get('nonce'))
    expect(url.toString()).not.toContain(r.nonce)
  })

  it('recusa state diferente, resposta sem pedido, repetida ou vencida', async () => {
    const a = await pedir()
    expect(lerRetorno('#id_token=abc&state=outro', a.armazem)).toEqual({ ok: false, motivo: 'invalido' })
    expect(lerRetorno(`#id_token=abc&state=${a.state}`, a.armazem)).toEqual({ ok: false, motivo: 'invalido' })
    expect(lerRetorno('#id_token=abc', memoria())).toEqual({ ok: false, motivo: 'invalido' })
    const b = await pedir()
    expect(lerRetorno(`#id_token=abc&state=${b.state}`, b.armazem, Date.now() + 11 * 60 * 1000).ok).toBe(false)
  })

  it('reconhece quando a pessoa cancela', async () => {
    const { armazem } = await pedir()
    expect(lerRetorno('#error=access_denied', armazem)).toEqual({ ok: false, motivo: 'cancelado' })
  })
})
