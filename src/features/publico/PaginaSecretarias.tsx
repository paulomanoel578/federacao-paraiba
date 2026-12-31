import { Esqueleto } from '../../components/Esqueleto'
import { TopoPagina } from '../../components/TopoPagina'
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
    <>
      <TopoPagina titulo="Secretarias">
        <p>As secretarias da federação na gestão atual.</p>
      </TopoPagina>
      <section className="min-h-96 bg-fundo pt-28 pb-20 sm:pt-36">
        <div className="mx-auto max-w-6xl px-4">
        {diretoria.isPending && <Esqueleto itens={4} item="h-60" className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4" />}
        {diretoria.isError && <p role="alert" className="text-center">Não foi possível carregar as secretarias.</p>}
        {diretoria.data && secretarias.length === 0 && <p className="text-center">Secretarias em atualização.</p>}
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {secretarias.map((m) => <CartaoMembro key={m.id} {...m} />)}
          </div>
        </div>
      </section>
    </>
  )
}
