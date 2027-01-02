import { describe, expect, it } from 'vitest'

import { ehPapelFederacao, PAPEIS, papelBase } from './papeis'

describe('papéis equivalentes', () => {
  it('vice-presidente e 2º secretário valem como presidente e secretário', () => {
    expect(papelBase('vice_presidente_ump')).toBe('presidente_ump')
    expect(papelBase('segundo_secretario_ump')).toBe('secretario_ump')
  })

  it('os demais papéis valem por si', () => {
    const outros = PAPEIS.filter((p) => p !== 'vice_presidente_ump' && p !== 'segundo_secretario_ump')
    expect(outros.map(papelBase)).toEqual(outros)
  })

  it('são papéis de UMP, não da federação', () => {
    expect(ehPapelFederacao('vice_presidente_ump')).toBe(false)
    expect(ehPapelFederacao('segundo_secretario_ump')).toBe(false)
  })
})
