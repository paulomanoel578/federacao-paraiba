// Datas exibidas em dd/mm/aaaa, fuso America/Fortaleza.

export const FUSO = 'America/Fortaleza'

const fmtData = new Intl.DateTimeFormat('pt-BR', {
  timeZone: FUSO,
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
})

const fmtDataHora = new Intl.DateTimeFormat('pt-BR', {
  timeZone: FUSO,
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
})

/** Instante (timestamptz) -> "dd/mm/aaaa" no fuso de Fortaleza. */
export function formatarData(instante: Date | string): string {
  return fmtData.format(new Date(instante))
}

/** Instante (timestamptz) -> "dd/mm/aaaa hh:mm" no fuso de Fortaleza. */
export function formatarDataHora(instante: Date | string): string {
  return fmtDataHora.format(new Date(instante)).replace(',', '')
}

/** Data pura do banco ("aaaa-mm-dd", tipo date) -> "dd/mm/aaaa", sem conversão de fuso. */
export function formatarDataISO(iso: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso)
  if (!m) throw new RangeError(`Data inválida: ${iso}`)
  return `${m[3]}/${m[2]}/${m[1]}`
}

/** "dd/mm/aaaa" -> "aaaa-mm-dd", validando o dia do calendário. Retorna null se inválida. */
export function dataBRparaISO(texto: string): string | null {
  const m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(texto.trim())
  if (!m) return null
  const [, d, mes, a] = m
  const dt = new Date(Date.UTC(Number(a), Number(mes) - 1, Number(d)))
  if (dt.getUTCFullYear() !== Number(a) || dt.getUTCMonth() !== Number(mes) - 1 || dt.getUTCDate() !== Number(d)) {
    return null
  }
  return `${a}-${mes}-${d}`
}

const fmtISO = new Intl.DateTimeFormat('en-CA', { timeZone: FUSO, year: 'numeric', month: '2-digit', day: '2-digit' })

/** Data de hoje (ou de `agora`) em Fortaleza, como "aaaa-mm-dd". */
export function hojeISO(agora: Date = new Date()): string {
  return fmtISO.format(agora)
}

/** Idade completa em `referencia` (data pura "aaaa-mm-dd"). */
export function calcularIdade(nascimentoISO: string, referenciaISO: string): number {
  const [an, mn, dn] = nascimentoISO.split('-').map(Number)
  const [ar, mr, dr] = referenciaISO.split('-').map(Number)
  let idade = ar - an
  if (mr < mn || (mr === mn && dr < dn)) idade--
  return idade
}
