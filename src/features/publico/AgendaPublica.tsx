import { Esqueleto } from '../../components/Esqueleto'
import { EventoPublico } from '../programacoes/EventoPublico'
import type { Programacao } from '../programacoes/programacoes'
import { useConfigSite } from './site'

type Props = {
  consulta: { isPending: boolean; isError: boolean }
  itens: readonly Programacao[]
  rotulo?: string
}

/** Lista de programações do site com os estados de espera, erro e agenda vazia. */
export function AgendaPublica({ consulta, itens, rotulo = 'Próximas programações' }: Props) {
  const instagram = useConfigSite().data?.instagram
  if (consulta.isPending) return <Esqueleto itens={2} item="h-32" className="space-y-4" />
  if (consulta.isError) {
    return <p role="alert" className="text-center">Não foi possível carregar a agenda. Confira a conexão e recarregue a página.</p>
  }
  if (itens.length === 0) {
    return (
      <p className="text-center text-lg">
        Nenhuma programação pública marcada por enquanto.
        {instagram && (
          <>
            {' '}
            Acompanhe as novidades em{' '}
            <a href={`https://instagram.com/${instagram}`} target="_blank" rel="noopener noreferrer">@{instagram}</a>.
          </>
        )}
      </p>
    )
  }
  return (
    <ul className="space-y-4" aria-label={rotulo}>
      {itens.map((p) => (
        <li key={p.id}>
          <EventoPublico programacao={p} />
        </li>
      ))}
    </ul>
  )
}
