import { TituloSecao } from '../../components/TituloSecao'
import { useTitulo } from '../../lib/titulo'
import { CartaoMembro } from '../diretoria/CartaoMembro'
import { FEDERACAO, useDiretoriaPublica } from '../diretoria/diretoria'
import { ehSecretaria } from './site'

/** Secretarias da federação: membros da diretoria vigente com cargo de secretaria (só quem consentiu). */
export function PaginaSecretarias() {
  useTitulo('Secretarias')
  const diretoria = useDiretoriaPublica(FEDERACAO)
  const secretarias = diretoria.data?.filter((m) => ehSecretaria(m.cargo)) ?? []

  return (
    <section className="bg-fundo pt-28 pb-20 sm:pt-36">
      <div className="mx-auto max-w-6xl px-4">
        <TituloSecao como="h1">Secretarias</TituloSecao>
        <p className="mx-auto mt-4 max-w-2xl text-center">As secretarias da federação na gestão atual.</p>
        {diretoria.isPending && <p className="mt-8 text-center" aria-live="polite">Carregando…</p>}
        {diretoria.isError && <p role="alert" className="mt-8 text-center">Não foi possível carregar as secretarias.</p>}
        {diretoria.data && secretarias.length === 0 && <p className="mt-8 text-center">Secretarias em atualização.</p>}
        <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {secretarias.map((m) => <CartaoMembro key={m.id} {...m} />)}
        </div>
      </div>
    </section>
  )
}
