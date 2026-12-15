import { csvDeSocios, gerarCsv, interpretarImportacao, lerCsv, MODELO_CSV } from './csv'

const HOJE = '2026-12-14'

describe('lerCsv', () => {
  it('lê ";" com aspas, BOM e CRLF', () => {
    expect(lerCsv('﻿a;b\r\n"x; y";"di""z"\r\n\r\n')).toEqual([
      ['a', 'b'],
      ['x; y', 'di"z'],
    ])
  })

  it('detecta "," como separador', () => {
    expect(lerCsv('a,b\n1,2')).toEqual([
      ['a', 'b'],
      ['1', '2'],
    ])
  })
})

describe('interpretarImportacao', () => {
  it('o modelo é válido', () => {
    const r = interpretarImportacao(MODELO_CSV, HOJE)
    expect('linhas' in r && r.linhas[0]).toEqual({
      numero: 2,
      erros: [],
      dados: {
        nome: 'Pessoa Exemplo Fictícia',
        data_nascimento: '2002-03-25',
        categoria: 'ativo',
        admitido_em: '2024-02-01',
        telefone: null,
        email: null,
      },
    })
  })

  it('aceita cabeçalho com acento e maiúsculas e categoria vazia', () => {
    const r = interpretarImportacao('Nome;Data Nascimento;Admitido_em\nAna Fictícia;01/01/2000;02/02/2020', HOJE)
    expect('linhas' in r && r.linhas[0].dados?.categoria).toBe('ativo')
  })

  it('aponta os erros de cada linha', () => {
    const r = interpretarImportacao(
      'nome;data_nascimento;categoria;admitido_em;telefone;email\n' +
        'X;31/02/2000;socio;01/01/2020;abc;sem-arroba\n' +
        'Ana Fictícia;01/01/2000;ativo;01/01/2020;;\n' +
        'ana fictícia;01/01/2000;ativo;01/01/2020;;\n',
      HOJE,
    )
    if (!('linhas' in r)) throw new Error(r.erro)
    expect(r.linhas[0].numero).toBe(2)
    expect(r.linhas[0].erros).toEqual([
      'nome inválido',
      'data de nascimento inválida (use dd/mm/aaaa)',
      'categoria deve ser ativo ou cooperador',
      'telefone inválido',
      'e-mail inválido',
    ])
    expect(r.linhas[1].erros).toEqual([])
    expect(r.linhas[2].erros).toEqual(['repetido no arquivo'])
  })

  it('recusa arquivo sem as colunas obrigatórias', () => {
    expect(interpretarImportacao('nome;idade\nAna;20', HOJE)).toEqual({
      erro: 'Coluna obrigatória ausente: data_nascimento, admitido_em. Use o modelo.',
    })
  })
})

describe('gerarCsv', () => {
  it('neutraliza fórmulas e escapa separadores', () => {
    expect(gerarCsv(['a'], [['=HYPERLINK("x")'], ['b;c']])).toBe('﻿a\r\n"\'=HYPERLINK(""x"")"\r\n"b;c"\r\n')
  })

  it('exporta sócios com datas dd/mm/aaaa', () => {
    const csv = csvDeSocios([
      {
        nome: 'Ana Fictícia',
        data_nascimento: '2000-01-02',
        categoria: 'ativo',
        situacao: 'arrolado',
        admitido_em: '2020-03-04',
        desligado_em: null,
        telefone: null,
        email: null,
      },
    ])
    expect(csv.split('\r\n')[1]).toBe('Ana Fictícia;02/01/2000;ativo;arrolado;04/03/2020;;;')
  })
})
