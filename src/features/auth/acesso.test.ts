import { decidirAcesso, VERSAO_TERMO } from './acesso'
import { vinculoVigente } from './papeis'

const perfil = (status: 'pendente' | 'ativo' | 'bloqueado', termo: string | null = VERSAO_TERMO) => ({
  status,
  termo_versao: termo,
})

describe('decidirAcesso', () => {
  it.each([
    [{ carregando: true, logado: false, perfil: null }, 'carregando'],
    [{ carregando: false, logado: false, perfil: null }, 'entrar'],
    [{ carregando: false, logado: true, perfil: undefined }, 'carregando'],
    [{ carregando: false, logado: true, perfil: perfil('pendente', null) }, 'termo'],
    [{ carregando: false, logado: true, perfil: perfil('ativo', '0') }, 'termo'],
    [{ carregando: false, logado: true, perfil: perfil('pendente') }, 'espera'],
    [{ carregando: false, logado: true, perfil: perfil('bloqueado', null) }, 'recusado'],
    [{ carregando: false, logado: true, perfil: perfil('ativo') }, 'liberado'],
  ] as const)('%o -> %s', (entrada, esperado) => {
    expect(decidirAcesso(entrada)).toBe(esperado)
  })
})

describe('vinculoVigente', () => {
  const base = { papel: 'socio' as const, ump_id: 'x', inicio: '2026-01-01', fim: '2026-12-31', encerrado_em: null }
  it('vale entre início e fim, inclusive', () => {
    expect(vinculoVigente(base, '2026-01-01')).toBe(true)
    expect(vinculoVigente(base, '2026-12-31')).toBe(true)
    expect(vinculoVigente(base, '2027-01-01')).toBe(false)
    expect(vinculoVigente(base, '2025-12-31')).toBe(false)
  })
  it('encerrado não vale', () => {
    expect(vinculoVigente({ ...base, encerrado_em: '2026-06-01T00:00:00Z' }, '2026-03-01')).toBe(false)
  })
})
