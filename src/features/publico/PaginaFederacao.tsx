import { TituloSecao } from '../../components/TituloSecao'
import { CartaoMembro } from '../diretoria/CartaoMembro'
import { FEDERACAO, useDiretoriaPublica } from '../diretoria/diretoria'

// Textos institucionais definitivos entram na Fase 9.
export function PaginaFederacao() {
  const diretoria = useDiretoriaPublica(FEDERACAO)

  return (
    <>
      <section className="bg-fundo pt-28 pb-16 sm:pt-36">
        <div className="mx-auto max-w-3xl px-4 text-center">
          <TituloSecao como="h1">A Federação</TituloSecao>
          <p className="mt-6">
            A Federação Paraíba de Mocidades reúne as Uniões de Mocidade Presbiteriana de João Pessoa, Santa Rita,
            Mamanguape, Cruz do Espírito Santo e Cabedelo.
          </p>
        </div>
      </section>

      <section className="bg-branco py-16">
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
