import { esquemaUmp, paraLinhaUmp } from './umps'

const base = { nome: 'UMP Teste', igreja: '', codigoIbge: '2507507', dataOrganizacao: '', instagram: '', site: '' }

describe('esquemaUmp', () => {
  it('cidade vem da malha do IBGE', () => {
    const d = esquemaUmp.parse(base)
    expect(paraLinhaUmp(d)).toMatchObject({ cidade: 'João Pessoa', codigo_ibge: '2507507', data_organizacao: null, redes_sociais: {} })
  })

  it('recusa código de cidade desconhecido', () => {
    expect(esquemaUmp.safeParse({ ...base, codigoIbge: '9999999' }).success).toBe(false)
  })

  it('normaliza o Instagram e valida o site', () => {
    const d = esquemaUmp.parse({ ...base, instagram: '@ump.teste', site: 'https://exemplo.org' })
    expect(paraLinhaUmp(d).redes_sociais).toEqual({ instagram: 'ump.teste', site: 'https://exemplo.org' })
    expect(esquemaUmp.safeParse({ ...base, site: 'http://inseguro.org' }).success).toBe(false)
    expect(esquemaUmp.safeParse({ ...base, instagram: 'com espaço' }).success).toBe(false)
  })
})
