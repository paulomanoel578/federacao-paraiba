import { describe, expect, it, vi } from 'vitest'

import { escapar, montarEmail, nomeSeguro, processarFila, provedorAppsScript, provedorTeste, type ItemFila, type Mensagem, type Modelo } from './emails.ts'

const APP = 'https://app.exemplo.test/'

describe('montarEmail', () => {
  const casos: [Modelo, Record<string, unknown>, RegExp, string][] = [
    ['usuario_pendente', { nome: 'Pessoa Fictícia' }, /Novo acesso/, '/app/admin/usuarios'],
    ['usuario_alocado', {}, /liberado/, '/app'],
    ['usuario_recusado', {}, /não aprovado/, '/'],
    ['envio_novo', { ump: 'UMP Teste', tipo: 'oficio', titulo: 'Ofício 1' }, /Novo envio: UMP Teste/, '/app/envios'],
    ['envio_respondido', { ump: 'UMP Teste', titulo: 'Relatório', status: 'devolvido' }, /devolvido/, '/app/envios'],
    ['envio_respondido', { ump: 'UMP Teste', titulo: 'Relatório', status: 'recebido' }, /recebido/, '/app/envios'],
    ['repasse_registrado', { ump: 'UMP Teste', ano: 2027 }, /per capita 2027/, '/app/per-capita'],
    ['repasse_confirmado', { ump: 'UMP Teste', ano: 2027 }, /confirmado/, '/app/per-capita'],
    ['per_capita_prazo', { ump: 'UMP Teste', ano: 2027, prazo: '2027-04-30', dias: 3 }, /vence em 3 dias/, '/app/per-capita'],
  ]
  it.each(casos)('%s', (modelo, dados, assunto, caminho) => {
    const e = montarEmail(modelo, dados, APP)
    expect(e.assunto).toMatch(assunto)
    expect(e.texto).toContain(`https://app.exemplo.test${caminho}`)
    expect(e.html).toContain(`href="https://app.exemplo.test${caminho}"`)
    expect(e.texto).toContain('Não responda')
  })

  it('prazo: hoje, amanhã e data em dd/mm/aaaa', () => {
    expect(montarEmail('per_capita_prazo', { ano: 2027, ump: 'U', prazo: '2027-04-30', dias: 0 }, APP).assunto).toMatch(/vence hoje/)
    const e = montarEmail('per_capita_prazo', { ano: 2027, ump: 'U', prazo: '2027-04-30', dias: 1 }, APP)
    expect(e.assunto).toMatch(/vence amanhã/)
    expect(e.texto).toContain('30/04/2027')
  })

  it('escapa o que vem do banco no HTML', () => {
    const e = montarEmail('envio_novo', { ump: 'UMP <b>X</b>', tipo: 'outro', titulo: '"><script>alert(1)</script>' }, APP)
    expect(e.html).not.toContain('<script>')
    expect(e.html).toContain('&lt;script&gt;')
    expect(escapar(`a&b'"`)).toBe('a&amp;b&#39;&quot;')
  })
})

describe('nomeSeguro', () => {
  it('mantém nomes comuns', () => {
    expect(nomeSeguro("Ana D'Ávila Fictícia-Souza")).toBe("Ana D'Ávila Fictícia-Souza")
  })
  it('não deixa link no aviso de novo acesso', () => {
    const e = montarEmail('usuario_pendente', { nome: 'Acesse https://golpe.exemplo.test/x agora' }, APP)
    expect(e.texto).not.toMatch(/golpe\.exemplo|\/x/)
    expect(e.html).not.toMatch(/golpe\.exemplo/)
    expect(nomeSeguro('a'.repeat(200))).toHaveLength(60)
    expect(montarEmail('usuario_pendente', { nome: '://' }, APP).texto).toContain('Uma pessoa entrou')
  })
})

function fila(n: number): ItemFila[] {
  return Array.from({ length: n }, (_, i) => ({ id: `id${i}`, destinatario: `p${i}@exemplo.test`, modelo: 'usuario_alocado', dados: {} }))
}

describe('processarFila', () => {
  it('envia e conclui cada item', async () => {
    const caixa: Mensagem[] = []
    const concluir = vi.fn().mockResolvedValue(undefined)
    const r = await processarFila({ reservar: async () => fila(3), concluir, enviar: provedorTeste(caixa), appUrl: APP })
    expect(r).toEqual({ enviado: 3, erro: 0, limite: 0 })
    expect(caixa.map((m) => m.para)).toEqual(['p0@exemplo.test', 'p1@exemplo.test', 'p2@exemplo.test'])
    expect(concluir).toHaveBeenCalledWith('id1', { resultado: 'enviado' })
  })

  it('exceção do provedor vira erro (nova tentativa), sem parar o lote', async () => {
    const enviar = vi.fn().mockRejectedValueOnce(new Error('rede caiu')).mockResolvedValue({ resultado: 'enviado' })
    const concluir = vi.fn().mockResolvedValue(undefined)
    const r = await processarFila({ reservar: async () => fila(2), concluir, enviar, appUrl: APP })
    expect(r).toEqual({ enviado: 1, erro: 1, limite: 0 })
    expect(concluir).toHaveBeenCalledWith('id0', { resultado: 'erro', erro: 'rede caiu' })
  })

  it('ao bater na cota, devolve o resto sem tentar', async () => {
    const enviar = vi.fn().mockResolvedValueOnce({ resultado: 'enviado' }).mockResolvedValue({ resultado: 'limite', erro: 'cota' })
    const concluir = vi.fn().mockResolvedValue(undefined)
    const r = await processarFila({ reservar: async () => fila(4), concluir, enviar, appUrl: APP })
    expect(enviar).toHaveBeenCalledTimes(2)
    expect(r).toEqual({ enviado: 1, erro: 0, limite: 3 })
  })
})

describe('provedorAppsScript', () => {
  const msg: Mensagem = { para: 'a@exemplo.test', assunto: 'A', texto: 't', html: '<p>t</p>' }
  const resposta = (corpo: unknown, status = 200) => vi.fn().mockResolvedValue(new Response(JSON.stringify(corpo), { status }))

  it('envia o segredo no corpo e interpreta as respostas', async () => {
    const f = resposta({ ok: true })
    expect(await provedorAppsScript('https://script.test/exec', 'segredo-ficticio', f)(msg)).toEqual({ resultado: 'enviado' })
    expect(JSON.parse(f.mock.calls[0][1].body)).toMatchObject({ segredo: 'segredo-ficticio', para: 'a@exemplo.test' })
    expect((await provedorAppsScript('u', 's', resposta({ ok: false, limite: true }))(msg)).resultado).toBe('limite')
    expect(await provedorAppsScript('u', 's', resposta({ ok: false, erro: 'não autorizado' }))(msg)).toEqual({
      resultado: 'erro',
      erro: 'não autorizado',
    })
    expect((await provedorAppsScript('u', 's', resposta({}, 500))(msg)).resultado).toBe('erro')
  })
})
