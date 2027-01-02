import { Constants, type Database } from '../../lib/database.types'

export type Papel = Database['public']['Enums']['papel']

export const PAPEIS = Constants.public.Enums.papel

export const ROTULO_PAPEL: Record<Papel, string> = {
  admin_federacao: 'Administrador da federação',
  tesoureiro_federacao: 'Tesoureiro da federação',
  mesa_federacao: 'Mesa da federação',
  presidente_ump: 'Presidente da UMP',
  vice_presidente_ump: 'Vice-presidente da UMP',
  secretario_ump: 'Secretário da UMP',
  segundo_secretario_ump: '2º Secretário da UMP',
  tesoureiro_ump: 'Tesoureiro da UMP',
  socio: 'Sócio',
}

const PAPEIS_FEDERACAO: readonly Papel[] = ['admin_federacao', 'tesoureiro_federacao', 'mesa_federacao']

export function ehPapelFederacao(papel: Papel): boolean {
  return PAPEIS_FEDERACAO.includes(papel)
}

/** Espelha privado.papel_base: o vice-presidente pode o mesmo que o presidente; o 2º secretário, o mesmo que o secretário. */
export function papelBase(papel: Papel): Papel {
  if (papel === 'vice_presidente_ump') return 'presidente_ump'
  if (papel === 'segundo_secretario_ump') return 'secretario_ump'
  return papel
}

export type VinculoBasico = {
  papel: Papel
  ump_id: string | null
  inicio: string
  fim: string | null
  encerrado_em: string | null
}

/** Espelha privado.tem_papel: começou, não passou do fim (inclusivo) e não foi encerrado. */
export function vinculoVigente(v: VinculoBasico, hojeISO: string): boolean {
  return v.encerrado_em === null && v.inicio <= hojeISO && (v.fim === null || v.fim >= hojeISO)
}
