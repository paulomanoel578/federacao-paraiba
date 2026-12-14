import { createBrowserRouter } from 'react-router'

import { PaginaEmConstrucao } from '../features/publico/PaginaEmConstrucao'
import { PaginaInicial } from '../features/publico/PaginaInicial'
import { LayoutInterno } from './layouts/LayoutInterno'
import { LayoutPublico } from './layouts/LayoutPublico'
import { NaoEncontrado } from './NaoEncontrado'

export const router = createBrowserRouter([
  {
    element: <LayoutPublico />,
    children: [
      { index: true, element: <PaginaInicial /> },
      { path: 'federacao', element: <PaginaEmConstrucao titulo="A Federação" /> },
      { path: 'umps', element: <PaginaEmConstrucao titulo="UMPs" /> },
      { path: 'secretarias', element: <PaginaEmConstrucao titulo="Secretarias" /> },
      { path: 'eventos', element: <PaginaEmConstrucao titulo="Eventos" /> },
      { path: 'downloads', element: <PaginaEmConstrucao titulo="Downloads" /> },
      { path: 'contato', element: <PaginaEmConstrucao titulo="Contato" /> },
      { path: '*', element: <NaoEncontrado /> },
    ],
  },
  {
    // Área interna: as guardas de login e papel entram na Fase 1.
    path: 'app',
    element: <LayoutInterno />,
    children: [{ index: true, element: <PaginaEmConstrucao titulo="Painel" /> }],
  },
])
