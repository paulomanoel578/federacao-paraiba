import { describe, expect, it } from 'vitest'

import { contarPorStatus, esquemaEnvio, pendentesDeReenvio } from './envios'

describe('envios', () => {
  const lista = [
    { id: '1', status: 'devolvido' as const, reenvio_de: null },
    { id: '2', status: 'recebido' as const, reenvio_de: '1' },
    { id: '3', status: 'devolvido' as const, reenvio_de: null },
    { id: '4', status: 'enviado' as const, reenvio_de: null },
  ]
  it('conta por situação', () => {
    expect(contarPorStatus(lista)).toEqual({ enviado: 1, recebido: 1, devolvido: 2 })
  })
  it('devolvido já reenviado não fica pendente', () => {
    expect(pendentesDeReenvio(lista).map((e) => e.id)).toEqual(['3'])
  })
  it('valida título e ano', () => {
    expect(esquemaEnvio.safeParse({ tipo: 'oficio', titulo: 'Ofício 1', ano: '' }).success).toBe(true)
    expect(esquemaEnvio.safeParse({ tipo: 'oficio', titulo: 'Of', ano: '' }).success).toBe(false)
    expect(esquemaEnvio.safeParse({ tipo: 'oficio', titulo: 'Ofício 1', ano: '26' }).success).toBe(false)
  })
})
