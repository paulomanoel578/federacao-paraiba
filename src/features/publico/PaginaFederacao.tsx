import { TituloSecao } from '../../components/TituloSecao'
import { useTitulo } from '../../lib/titulo'
import { CartaoMembro } from '../diretoria/CartaoMembro'
import { FEDERACAO, useDiretoriaPublica } from '../diretoria/diretoria'
import { paragrafos, useConfigSite } from './site'

export function PaginaFederacao() {
  useTitulo('A Federação')
  const diretoria = useDiretoriaPublica(FEDERACAO)
  const site = useConfigSite()

  return (
    <>
      <section className="bg-fundo pt-28 pb-16 sm:pt-36">
        <div className="mx-auto max-w-3xl space-y-4 px-4 text-center">
          <TituloSecao como="h1">A Federação</TituloSecao>
          <div className="min-h-32 space-y-4">
            {site.isPending && <p aria-live="polite">Carregando…</p>}
            {site.data && paragrafos(site.data.sobre).map((p, i) => <p key={i}>{p}</p>)}
          </div>
        </div>
      </section>

      <section className="min-h-[28rem] bg-branco py-16">
        <div className="mx-auto max-w-6xl px-4">
          <TituloSecao>Diretoria</TituloSecao>
          {diretoria.isPending && <p className="mt-8 text-center" aria-live="polite">Carregando…</p>}
          {diretoria.isError && <p role="alert" className="mt-8 text-center">Não foi possível carregar a diretoria.</p>}
          {diretoria.data?.length === 0 && <p className="mt-8 text-center">Diretoria em atualização.</p>}
          <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {diretoria.data?.map((m) => <CartaoMembro key={m.id} {...m} />)}
          </div>
        </div>
      </section>
    </>
  )
}
