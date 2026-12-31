import { Cartao } from '../../components/Cartao'
import { Esqueleto } from '../../components/Esqueleto'
import { TopoPagina } from '../../components/TopoPagina'
import { useTitulo } from '../../lib/titulo'
import { separarGtsi, useDocumentos } from './documentos'
import { ItemDocumento, ListaPorCategoria } from './PaginaDocumentos'

/** Página pública: documentos marcados como públicos pelo admin (o banco só entrega esses sem login). */
export function PaginaDownloads() {
  useTitulo('Downloads')
  const documentos = useDocumentos(true)
  const { atual, demais } = separarGtsi(documentos.data ?? [])

  return (
    <>
      <TopoPagina titulo="Downloads">
        <p>Materiais da federação para as UMPs.</p>
      </TopoPagina>
      <section className="min-h-96 bg-fundo pt-28 pb-20 sm:pt-36">
      <div className="mx-auto max-w-4xl space-y-6 px-4">
        {documentos.isPending && <Esqueleto itens={2} item="h-28" className="space-y-4" />}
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
    </>
  )
}
