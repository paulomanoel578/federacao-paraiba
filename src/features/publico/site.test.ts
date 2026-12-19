import { describe, expect, it } from 'vitest'

import { ehSecretaria, esquemaSite, paragrafos } from './site'

describe('site', () => {
  it('quebra o texto em parágrafos', () => {
    expect(paragrafos('Primeiro\ncontinua.\n\n\nSegundo.  ')).toEqual(['Primeiro continua.', 'Segundo.'])
  })
  it('reconhece cargos de secretaria', () => {
    expect(ehSecretaria('Secretário de Missões')).toBe(true)
    expect(ehSecretaria('secretária da Música')).toBe(true)
    expect(ehSecretaria('Secretária Executiva')).toBe(false)
    expect(ehSecretaria('1º Secretário')).toBe(false)
    expect(ehSecretaria('2ª Secretária')).toBe(false)
    expect(ehSecretaria('Presidente')).toBe(false)
    expect(ehSecretaria('Tesoureiro')).toBe(false)
  })
  it('valida e normaliza o formulário', () => {
    const r = esquemaSite.safeParse({ sobre: 'Texto institucional fictício longo.', emailContato: '', instagram: '@fed.pb' })
    expect(r.success && r.data.instagram).toBe('fed.pb')
    expect(esquemaSite.safeParse({ sobre: 'curto', emailContato: '', instagram: '' }).success).toBe(false)
    expect(esquemaSite.safeParse({ sobre: 'Texto institucional fictício longo.', emailContato: 'x@', instagram: '' }).success).toBe(false)
  })
})
