import { describe, expect, it } from 'vitest'

import { atalhosCelular, comAlertas, menuInterno } from './navegacaoInterna'

const rotas = (g: ReturnType<typeof menuInterno>) => g.flatMap((x) => x.itens.map((i) => i.para))

describe('menu interno', () => {
  it('tesoureiro da UMP vê finanças e a UMP, sem administração', () => {
    const r = rotas(menuInterno({ ehAdmin: false, papeis: ['tesoureiro_ump'] }))
    expect(r).toEqual(
      expect.arrayContaining(['/app/tesouraria', '/app/contribuicoes', '/app/per-capita', '/app/socios', '/app/envios']),
    )
    expect(r).not.toContain('/app/diretoria')
    expect(r.some((x) => x.startsWith('/app/admin'))).toBe(false)
  })

  it('sócio vê só programações e documentos', () => {
    expect(rotas(menuInterno({ ehAdmin: false, papeis: ['socio'] }))).toEqual(['/app/programacoes', '/app/documentos'])
  })

  it('mesa da federação vê per capita e envios, não a tesouraria das UMPs', () => {
    const r = rotas(menuInterno({ ehAdmin: false, papeis: ['mesa_federacao'] }))
    expect(r).toContain('/app/per-capita')
    expect(r).toContain('/app/envios')
    expect(r).not.toContain('/app/tesouraria')
  })

  it('admin vê a administração e a diretoria', () => {
    const g = menuInterno({ ehAdmin: true, papeis: ['admin_federacao'] })
    expect(g.map((x) => x.titulo)).toContain('Administração')
    expect(rotas(g)).toContain('/app/diretoria')
  })

  it('vice-presidente e 2º secretário veem o mesmo menu do titular', () => {
    const menu = (papel: 'presidente_ump' | 'vice_presidente_ump' | 'secretario_ump' | 'segundo_secretario_ump') =>
      menuInterno({ ehAdmin: false, papeis: [papel] })
    expect(menu('vice_presidente_ump')).toEqual(menu('presidente_ump'))
    expect(menu('segundo_secretario_ump')).toEqual(menu('secretario_ump'))
  })

  it('sem papel vigente, menu vazio', () => {
    expect(menuInterno({ ehAdmin: false, papeis: [] })).toEqual([])
  })

  it('celular: até 4 itens cabem; acima disso, 3 e "Mais"', () => {
    const socio = atalhosCelular(menuInterno({ ehAdmin: false, papeis: ['socio'] }))
    expect(socio).toMatchObject({ temMais: false })
    expect(socio.atalhos).toHaveLength(2)
    const tes = atalhosCelular(menuInterno({ ehAdmin: false, papeis: ['tesoureiro_ump'] }))
    expect(tes.atalhos.map((a) => a.rotulo)).toEqual(['Tesouraria', 'Contribuições', 'Per capita'])
    expect(tes.temMais).toBe(true)
  })

  it('alerta de pendências aparece no item e, no celular, no "Mais"', () => {
    const g = comAlertas(menuInterno({ ehAdmin: true, papeis: ['admin_federacao'] }), { '/app/admin/usuarios': 2 })
    expect(g.flatMap((x) => x.itens).find((i) => i.para === '/app/admin/usuarios')?.alerta).toBe(2)
    expect(atalhosCelular(g).alertaEmMais).toBe(2)
  })
})
