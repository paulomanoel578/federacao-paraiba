import { Esqueleto } from '../../components/Esqueleto'
import { TituloSecao } from '../../components/TituloSecao'
import { TopoPagina } from '../../components/TopoPagina'
import { useTitulo } from '../../lib/titulo'
import { CartaoMembro } from '../diretoria/CartaoMembro'
import { FEDERACAO, useDiretoriaPublica } from '../diretoria/diretoria'
import { ehSecretaria, paragrafos, useConfigSite } from './site'

export function PaginaFederacao() {
  useTitulo('A Federação')
  const diretoria = useDiretoriaPublica(FEDERACAO)
  const site = useConfigSite()
  const mesa = diretoria.data?.filter((m) => !ehSecretaria(m.cargo))
  const secretarias = diretoria.data?.filter((m) => ehSecretaria(m.cargo)) ?? []

  return (
    <>
      <TopoPagina titulo="A Federação">
        <div className="min-h-32 space-y-4">
          {site.isPending && <span className="sr-only" aria-live="polite">Carregando…</span>}
          {site.data && paragrafos(site.data.sobre).map((p, i) => <p key={i}>{p}</p>)}
        </div>
      </TopoPagina>

      <section className="min-h-[28rem] bg-fundo pt-28 pb-20 sm:pt-36">
        <div className="mx-auto max-w-6xl px-4">
          <TituloSecao>Diretoria</TituloSecao>
          {diretoria.isPending && <Esqueleto itens={4} item="h-60" className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-4" />}
          {diretoria.isError && <p role="alert" className="mt-8 text-center">Não foi possível carregar a diretoria.</p>}
          {mesa?.length === 0 && <p className="mt-8 text-center">Diretoria em atualização.</p>}
          <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {mesa?.map((m) => <CartaoMembro key={m.id} {...m} />)}
          </div>
        </div>
      </section>

      {secretarias.length > 0 && (
        <section className="bg-branco py-20">
          <div className="mx-auto max-w-6xl px-4">
            <TituloSecao>Secretarias</TituloSecao>
            <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
              {secretarias.map((m) => <CartaoMembro key={m.id} {...m} />)}
            </div>
          </div>
        </section>
      )}
    </>
  )
}
