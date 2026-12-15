import { agruparPorMunicipio, municipioPorCodigo, MUNICIPIOS } from './municipios'

describe('municípios', () => {
  it('tem os 223 municípios da Paraíba', () => {
    expect(MUNICIPIOS).toHaveLength(223)
  })

  it('posiciona as cidades da federação no litoral (leste do mapa)', () => {
    for (const codigo of ['2507507', '2503209', '2513703', '2504900', '2508901']) {
      const m = municipioPorCodigo(codigo)!
      expect(m.x).toBeGreaterThan(850)
      expect(m.y).toBeGreaterThan(150)
      expect(m.y).toBeLessThan(350)
    }
    // Cajazeiras fica no extremo oeste.
    expect(municipioPorCodigo('2503704')!.x).toBeLessThan(150)
  })

  it('agrupa só UMPs ativas por município', () => {
    const grupos = agruparPorMunicipio([
      { id: '1', nome: 'UMP Mandacaru', codigo_ibge: '2507507', status: 'ativa' as const },
      { id: '2', nome: 'UMP Memorial', codigo_ibge: '2507507', status: 'desativada' as const },
      { id: '3', nome: 'UMP Cabedelo', codigo_ibge: '2503209', status: 'ativa' as const },
      { id: '4', nome: 'UMP Abc', codigo_ibge: '2507507', status: 'ativa' as const },
    ])
    expect(grupos.map((g) => g.municipio.nome)).toEqual(['Cabedelo', 'João Pessoa'])
    expect(grupos[1].umps.map((u) => u.nome)).toEqual(['UMP Abc', 'UMP Mandacaru'])
  })
})
