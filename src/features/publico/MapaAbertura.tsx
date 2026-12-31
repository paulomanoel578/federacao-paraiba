import { Link } from 'react-router'

import { agruparPorMunicipio } from '../mapa/municipios'
import type { Ump } from '../umps/umps'

const lista = new Intl.ListFormat('pt-BR', { type: 'conjunction' })

/** Mapa da Paraíba na abertura do site, com as cidades que têm UMP acesas. Leva ao mapa completo. */
export function MapaAbertura({ umps }: { umps: readonly Ump[] | undefined }) {
  const grupos = agruparPorMunicipio(umps ?? [])
  const total = grupos.reduce((n, g) => n + g.umps.length, 0)
  return (
    <Link to="/umps" viewTransition className="group block text-branco no-underline">
      <svg viewBox="0 20 1000 560" className="mapa-surgir block h-auto w-full overflow-visible" aria-hidden="true">
        <image href="/marca/mapa-paraiba-escuro.svg" width={1000} height={600} />
        {grupos.map(({ municipio }, i) => {
          const atraso = `pino-${Math.min(i + 1, 4)}`
          return (
            <g key={municipio.codigo}>
              <circle cx={municipio.x} cy={municipio.y} r={14} className={`pino-onda fill-destaque ${atraso}`} />
              <circle cx={municipio.x} cy={municipio.y} r={12} strokeWidth={4} className={`pino fill-destaque stroke-branco ${atraso}`} />
            </g>
          )
        })}
      </svg>
      <span className="mt-4 block min-h-14 text-center text-lg lg:text-right">
        {total > 0 && (
          <>
            {total} {total === 1 ? 'UMP' : 'UMPs'} em {lista.format(grupos.map((g) => g.municipio.nome))}.{' '}
            <span className="font-semibold underline underline-offset-4 group-hover:decoration-2">Ver o mapa</span>
          </>
        )}
      </span>
    </Link>
  )
}
