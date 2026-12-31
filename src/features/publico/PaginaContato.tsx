import { Link } from 'react-router'

import { Esqueleto } from '../../components/Esqueleto'
import { TopoPagina } from '../../components/TopoPagina'
import { useTitulo } from '../../lib/titulo'
import { useConfigSite } from './site'

const linha = 'border-b border-marinho/15 py-6'
const link = 'mt-1 block font-titulo text-xl font-bold break-words sm:text-2xl'

export function PaginaContato() {
  useTitulo('Contato')
  const site = useConfigSite()
  const d = site.data

  return (
    <>
      <TopoPagina titulo="Contato">
        <p>Fale com a diretoria da federação ou direto com uma UMP.</p>
      </TopoPagina>
      <section className="min-h-96 bg-branco pt-24 pb-20 sm:pt-32">
        <div className="mx-auto max-w-3xl px-4">
          {site.isPending && <Esqueleto itens={2} item="h-20" className="space-y-4" />}
          {site.isError && <p role="alert" className="text-center">Não foi possível carregar os contatos.</p>}
          {d && (
            <ul>
              {d.email_contato && (
                <li className={linha}>
                  <span>E-mail</span>
                  <a href={`mailto:${d.email_contato}`} className={link}>{d.email_contato}</a>
                </li>
              )}
              {d.instagram && (
                <li className={linha}>
                  <span>Instagram</span>
                  <a href={`https://instagram.com/${d.instagram}`} target="_blank" rel="noopener noreferrer" className={link}>
                    @{d.instagram}
                  </a>
                </li>
              )}
              {!d.email_contato && !d.instagram && <li className={linha}>Contatos em atualização.</li>}
              <li className={linha}>
                <span>Contato de uma UMP</span>
                <Link to="/umps" viewTransition className={link}>Encontrar a UMP no mapa</Link>
              </li>
            </ul>
          )}
        </div>
      </section>
    </>
  )
}
