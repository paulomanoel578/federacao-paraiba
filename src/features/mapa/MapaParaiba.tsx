import { useState } from 'react'

import { enquadrar, ESTADO_INTEIRO, paraViewBox } from './enquadramento'
import { agruparPorMunicipio, type UmpNoMapa } from './municipios'

type Props<T extends UmpNoMapa> = {
  umps: readonly T[]
  /** Conteúdo de cada UMP na lista da cidade escolhida. */
  renderUmp?: (ump: T) => React.ReactNode
}

/** Mapa da Paraíba (base: public/marca/mapa-paraiba.svg) com marcadores nas cidades das UMPs ativas.
 *  Abre aproximado na região das UMPs. Tocar no marcador lista as UMPs.
 *  A versão em lista abaixo atende leitores de tela e teclado. */
export function MapaParaiba<T extends UmpNoMapa>({ umps, renderUmp = (u) => u.nome }: Props<T>) {
  const grupos = agruparPorMunicipio(umps)
  const [codigo, setCodigo] = useState<string | null>(null)
  const [inteiro, setInteiro] = useState(false)
  const escolhido = grupos.find((g) => g.municipio.codigo === codigo) ?? null

  const regiao = enquadrar(grupos.map((g) => g.municipio))
  const caixa = inteiro ? ESTADO_INTEIRO : regiao
  const podeAproximar = regiao.largura < ESTADO_INTEIRO.largura
  // Marcador com tamanho constante na tela, qualquer que seja o recorte.
  const r = caixa.largura * 0.028

  return (
    <div>
      <div className="relative mx-auto w-full max-w-4xl overflow-hidden rounded-cartao bg-branco shadow-cartao">
        <svg viewBox={paraViewBox(caixa)} className="block h-auto w-full" aria-hidden="true">
          <image href="/marca/mapa-paraiba.svg" x={0} y={0} width={1000} height={600} />
          {grupos.map(({ municipio, umps: lista }) => {
            const ativo = municipio.codigo === codigo
            return (
              <g
                key={municipio.codigo}
                className="cursor-pointer"
                onClick={() => setCodigo(ativo ? null : municipio.codigo)}
                data-municipio={municipio.nome}
              >
                {/* Área de toque generosa para o celular. */}
                <circle cx={municipio.x} cy={municipio.y} r={r * 2} fill="transparent" />
                <circle
                  cx={municipio.x}
                  cy={municipio.y}
                  r={ativo ? r * 1.25 : r}
                  className={ativo ? 'fill-destaque' : 'fill-marinho'}
                  stroke="white"
                  strokeWidth={r * 0.25}
                />
                <text
                  x={municipio.x}
                  y={municipio.y + r * 0.4}
                  textAnchor="middle"
                  fontSize={r * 1.1}
                  className="pointer-events-none fill-branco font-sistema font-bold"
                >
                  {lista.length}
                </text>
                {!inteiro && (
                  <text
                    x={municipio.x - r * 1.6}
                    y={municipio.y + r * 0.4}
                    textAnchor="end"
                    fontSize={r * 1.0}
                    className="pointer-events-none fill-marinho font-sistema font-bold"
                    stroke="white"
                    strokeWidth={r * 0.3}
                    paintOrder="stroke"
                  >
                    {municipio.nome}
                  </text>
                )}
              </g>
            )
          })}
        </svg>
        {podeAproximar && (
          <button
            type="button"
            onClick={() => setInteiro(!inteiro)}
            className="absolute right-2 bottom-2 rounded-md bg-branco/90 px-3 py-1.5 font-sistema text-sm font-semibold text-marinho shadow"
          >
            {inteiro ? 'Aproximar' : 'Ver o estado inteiro'}
          </button>
        )}
      </div>

      {escolhido && (
        <div className="mx-auto mt-4 max-w-md rounded-cartao bg-branco p-4 shadow-cartao" aria-live="polite">
          <p className="font-titulo text-lg font-bold text-marinho">{escolhido.municipio.nome}</p>
          <ul className="mt-2 space-y-1">
            {escolhido.umps.map((u) => (
              <li key={u.id}>{renderUmp(u)}</li>
            ))}
          </ul>
        </div>
      )}

      <section className="mx-auto mt-6 max-w-2xl" aria-label="UMPs por cidade">
        <h2 className="sr-only">UMPs por cidade (versão em lista)</h2>
        <ul className="grid gap-3 sm:grid-cols-2">
          {grupos.map(({ municipio, umps: lista }) => (
            <li key={municipio.codigo}>
              <button
                type="button"
                onClick={() => setCodigo(municipio.codigo)}
                aria-pressed={municipio.codigo === codigo}
                className="w-full rounded-cartao bg-branco p-4 text-left shadow-cartao hover:ring-2 hover:ring-primaria/40"
              >
                <span className="font-titulo font-bold text-marinho">{municipio.nome}</span>
                <span className="block text-sm">
                  {lista.length} {lista.length === 1 ? 'UMP' : 'UMPs'}: {lista.map((u) => u.nome).join(', ')}
                </span>
              </button>
            </li>
          ))}
        </ul>
      </section>
    </div>
  )
}
