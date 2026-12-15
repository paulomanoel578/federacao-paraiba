import dados from './municipios-pb.json'

/** Municípios da Paraíba com o ponto do marcador no viewBox 0 0 1000 600 de mapa-paraiba.svg.
 *  Gerado por tools/gerar_centroides.py (mesma projeção de tools/gerar_mapa.py). */
export type Municipio = { codigo: string; nome: string; x: number; y: number }

export const MUNICIPIOS: readonly Municipio[] = dados

const porCodigo = new Map(MUNICIPIOS.map((m) => [m.codigo, m]))

export function municipioPorCodigo(codigo: string | null | undefined): Municipio | undefined {
  return codigo ? porCodigo.get(codigo) : undefined
}

export type UmpNoMapa = { id: string; nome: string; codigo_ibge: string; status: 'ativa' | 'desativada' }

export type Marcador<T extends UmpNoMapa> = { municipio: Municipio; umps: T[] }

/** Agrupa as UMPs ativas por município, na ordem dos nomes. */
export function agruparPorMunicipio<T extends UmpNoMapa>(umps: readonly T[]): Marcador<T>[] {
  const grupos = new Map<string, Marcador<T>>()
  for (const u of umps) {
    if (u.status !== 'ativa') continue
    const municipio = municipioPorCodigo(u.codigo_ibge)
    if (!municipio) continue
    const g = grupos.get(municipio.codigo) ?? { municipio, umps: [] }
    g.umps.push(u)
    grupos.set(municipio.codigo, g)
  }
  for (const g of grupos.values()) g.umps.sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'))
  return [...grupos.values()].sort((a, b) => a.municipio.nome.localeCompare(b.municipio.nome, 'pt-BR'))
}
