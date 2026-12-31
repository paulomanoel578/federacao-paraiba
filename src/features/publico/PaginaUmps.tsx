import { Link } from 'react-router'

import { Esqueleto } from '../../components/Esqueleto'
import { TopoPagina } from '../../components/TopoPagina'
import { urlPublica } from '../../lib/armazenamento'
import { useTitulo } from '../../lib/titulo'
import { MapaParaiba } from '../mapa/MapaParaiba'
import { useUmps } from '../umps/umps'

export function PaginaUmps() {
  useTitulo('UMPs')
  const umps = useUmps()
  const desativadas = umps.data?.filter((u) => u.status === 'desativada') ?? []

  return (
    <>
      <TopoPagina titulo="UMPs">
        <p>Escolha uma cidade para ver as UMPs da federação.</p>
      </TopoPagina>
      <section className="bg-fundo pt-24 pb-20 sm:pt-32">
      <div className="mx-auto max-w-6xl px-4">
        {umps.isPending && <Esqueleto itens={1} item="h-[32rem]" />}
        {umps.isError && <p role="alert" className="mt-8 text-center">Não foi possível carregar as UMPs.</p>}
        {umps.data && (
          <div>
            <MapaParaiba
              umps={umps.data}
              renderUmp={(u) => (
                <span className="flex items-center gap-2">
                  {u.logo_path && <img src={urlPublica(u.logo_path)!} alt="" className="h-8 w-8 rounded object-contain" />}
                  <span>
                    <Link to={`/umps/${u.id}`} viewTransition className="font-semibold">{u.nome}</Link>
                    {u.igreja && <span className="block text-sm text-texto/80">{u.igreja}</span>}
                    {u.redes_sociais.instagram && (
                      <a href={`https://instagram.com/${u.redes_sociais.instagram}`} target="_blank" rel="noopener noreferrer" className="text-sm">
                        @{u.redes_sociais.instagram}
                      </a>
                    )}
                  </span>
                </span>
              )}
            />
          </div>
        )}

        {desativadas.length > 0 && (
          <div className="mt-10">
            <h2 className="text-lg">UMPs desativadas</h2>
            <ul className="mt-2 space-y-1 text-sm">
              {desativadas.map((u) => (
                <li key={u.id}>
                  {u.nome} ({u.cidade}) <span className="rounded bg-texto/10 px-2 py-0.5 font-sistema text-xs font-semibold uppercase">Desativada</span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
      </section>
    </>
  )
}
