import { useEffect } from 'react'

const SITE = 'Federação Paraíba de Mocidades'

/** Título da aba: "Página | Federação Paraíba de Mocidades" (só o nome do site na página inicial). */
export function tituloDaPagina(titulo?: string) {
  return titulo ? `${titulo} | ${SITE}` : SITE
}

export function useTitulo(titulo?: string) {
  useEffect(() => {
    document.title = tituloDaPagina(titulo)
  }, [titulo])
}
