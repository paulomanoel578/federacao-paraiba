import { Cartao } from '../../components/Cartao'
import { TituloSecao } from '../../components/TituloSecao'
import { useTitulo } from '../../lib/titulo'
import { separarGtsi, useDocumentos } from './documentos'
import { ItemDocumento, ListaPorCategoria } from './PaginaDocumentos'

/** Página pública: documentos marcados como públicos pelo admin (o banco só entrega esses sem login). */
export function PaginaDownloads() {
  useTitulo('Downloads')
  const documentos = useDocumentos(true)
  const { atual, demais } = separarGtsi(documentos.data ?? [])

  return (
    <section className="bg-fundo pt-28 pb-20 sm:pt-36">
      <div className="mx-auto max-w-4xl space-y-6 px-4">
        <TituloSecao como="h1">Downloads</TituloSecao>
        <p className="text-center">Materiais da federação para as UMPs.</p>
        {documentos.isPending && <p aria-live="polite">Carregando…</p>}
        {documentos.isError && <p role="alert">Não foi possível carregar os documentos.</p>}
        {atual && (
          <Cartao>
            <h2 className="text-lg">GTSI (versão atual)</h2>
            <div className="mt-2">
              <ItemDocumento documento={atual} destaque />
            </div>
          </Cartao>
        )}
        {documentos.data && (demais.length > 0 || !atual) && <ListaPorCategoria documentos={demais} />}
      </div>
    </section>
  )
}
