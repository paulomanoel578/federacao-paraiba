import { Link } from 'react-router'
import { useTitulo } from '../lib/titulo'

export function NaoEncontrado() {
  useTitulo('Página não encontrada')
  return (
    <section className="mx-auto max-w-3xl px-4 pt-32 pb-20 text-center">
      <h1 className="text-3xl">Página não encontrada</h1>
      <p className="mt-4">
        <Link to="/" className="font-semibold underline">
          Voltar ao início
        </Link>
      </p>
    </section>
  )
}
