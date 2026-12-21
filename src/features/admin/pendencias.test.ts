import { describe, expect, it } from 'vitest'

import { semPapel, textoPendencias } from './pendencias'

describe('pendências de acesso', () => {
  const hoje = '2026-12-21'
  const pessoas = [{ id: 'a' }, { id: 'b' }, { id: 'c' }, { id: 'd' }]

  it('quem não tem vínculo em aberto está sem papel', () => {
    const vinculos = [
      { perfil_id: 'a', fim: null, encerrado_em: null },
      { perfil_id: 'b', fim: '2026-12-01', encerrado_em: null }, // gestão terminou
      { perfil_id: 'c', fim: null, encerrado_em: '2026-11-01' }, // encerrado
      { perfil_id: 'd', fim: '2026-12-21', encerrado_em: null }, // termina hoje: ainda vale
    ]
    expect(semPapel(pessoas, vinculos, hoje).map((p) => p.id)).toEqual(['b', 'c'])
  })

  it('texto no singular e no plural', () => {
    expect(textoPendencias(1, 0)).toBe('1 pessoa aguarda liberação')
    expect(textoPendencias(2, 1)).toBe('2 pessoas aguardam liberação e 1 pessoa está sem papel')
    expect(textoPendencias(0, 3)).toBe('3 pessoas estão sem papel')
    expect(textoPendencias(0, 0)).toBe('')
  })
})
