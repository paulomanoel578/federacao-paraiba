import { calcularIdade, dataBRparaISO, formatarData, formatarDataHora, formatarDataISO, hojeISO } from './datas'

describe('datas', () => {
  it('usa o fuso de Fortaleza (UTC-3)', () => {
    // 01/01/2027 02:00 UTC ainda é 31/12/2026 em Fortaleza.
    expect(formatarData('2027-01-01T02:00:00Z')).toBe('31/12/2026')
    expect(formatarDataHora('2026-12-14T15:30:00Z')).toBe('14/12/2026 12:30')
  })

  it('formata data pura sem mudar o dia', () => {
    expect(formatarDataISO('2026-03-01')).toBe('01/03/2026')
  })

  it('converte dd/mm/aaaa para ISO e valida o calendário', () => {
    expect(dataBRparaISO('29/02/2028')).toBe('2028-02-29')
    expect(dataBRparaISO('29/02/2027')).toBeNull()
    expect(dataBRparaISO('2027-01-01')).toBeNull()
  })

  it('hoje em Fortaleza como ISO', () => {
    expect(hojeISO(new Date('2027-01-01T02:00:00Z'))).toBe('2026-12-31')
  })

  it('calcula idade completa', () => {
    expect(calcularIdade('2000-12-15', '2026-12-14')).toBe(25)
    expect(calcularIdade('2000-12-14', '2026-12-14')).toBe(26)
  })
})
