import { TituloSecao } from '../../components/TituloSecao'

export function PaginaEmConstrucao({ titulo }: { titulo: string }) {
  return (
    <section className="bg-fundo pt-28 pb-20 sm:pt-36">
      <div className="mx-auto max-w-3xl px-4 text-center">
        <TituloSecao como="h1">{titulo}</TituloSecao>
        <p className="mt-6">Esta página está em construção.</p>
      </div>
    </section>
  )
}
