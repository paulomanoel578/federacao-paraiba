import { createBrowserRouter } from 'react-router'

import { PainelUsuarios } from '../features/admin/PainelUsuarios'
import { GuardaApp } from '../features/auth/GuardaApp'
import { PaginaEntrar } from '../features/auth/PaginaEntrar'
import { Painel } from '../features/auth/Painel'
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
  { path: 'entrar', element: <PaginaEntrar /> },
  {
    path: 'app',
    element: <LayoutInterno />,
    children: [
      {
        element: <GuardaApp />,
        children: [
          { index: true, element: <Painel /> },
          { path: 'admin/usuarios', element: <PainelUsuarios /> },
        ],
      },
    ],
  },
])
