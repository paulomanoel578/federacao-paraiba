import { Link } from 'react-router'

import { Cartao } from '../../components/Cartao'
import { TituloSecao } from '../../components/TituloSecao'
import { useTitulo } from '../../lib/titulo'
import { useConfigSite } from './site'

export function PaginaContato() {
  useTitulo('Contato')
  const site = useConfigSite()
  const d = site.data

  return (
    <section className="bg-fundo pt-28 pb-20 sm:pt-36">
      <div className="mx-auto max-w-3xl space-y-6 px-4">
        <TituloSecao como="h1">Contato</TituloSecao>
        {site.isPending && <p className="text-center" aria-live="polite">Carregando…</p>}
        {site.isError && <p role="alert" className="text-center">Não foi possível carregar os contatos.</p>}
        {d && (
          <Cartao>
            <h2 className="text-lg">Federação Paraíba de Mocidades</h2>
            <ul className="mt-3 space-y-2">
              {d.email_contato && (
                <li>
                  <span className="font-semibold">E-mail: </span>
                  <a href={`mailto:${d.email_contato}`}>{d.email_contato}</a>
                </li>
              )}
              {d.instagram && (
                <li>
                  <span className="font-semibold">Instagram: </span>
                  <a href={`https://instagram.com/${d.instagram}`} target="_blank" rel="noopener noreferrer">
                    @{d.instagram}
                  </a>
                </li>
              )}
              {!d.email_contato && !d.instagram && <li>Contatos em atualização.</li>}
            </ul>
          </Cartao>
        )}
        <Cartao>
          <h2 className="text-lg">UMPs</h2>
          <p className="mt-2">
            Para falar com uma UMP, veja a página dela em <Link to="/umps">UMPs</Link>.
          </p>
        </Cartao>
      </div>
    </section>
  )
}
