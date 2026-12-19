import { createBrowserRouter } from 'react-router'

import { PainelUsuarios } from '../features/admin/PainelUsuarios'
import { PaginaContribuicoes } from '../features/contribuicoes/PaginaContribuicoes'
import { PaginaDiretoria } from '../features/diretoria/PaginaDiretoria'
import { GuardaApp } from '../features/auth/GuardaApp'
import { PaginaEntrar } from '../features/auth/PaginaEntrar'
import { Painel } from '../features/auth/Painel'
import { PaginaEmConstrucao } from '../features/publico/PaginaEmConstrucao'
import { PaginaFederacao } from '../features/publico/PaginaFederacao'
import { PaginaPerCapita } from '../features/percapita/PaginaPerCapita'
import { PaginaDocumentos } from '../features/documentos/PaginaDocumentos'
import { PaginaDownloads } from '../features/documentos/PaginaDownloads'
import { PainelEmails } from '../features/emails/PainelEmails'
import { PaginaEnvios } from '../features/envios/PaginaEnvios'
import { PaginaEventos } from '../features/programacoes/PaginaEventos'
import { PaginaProgramacoes } from '../features/programacoes/PaginaProgramacoes'
import { PaginaInicial } from '../features/publico/PaginaInicial'
import { PaginaUmps } from '../features/publico/PaginaUmps'
import { PaginaSocios } from '../features/socios/PaginaSocios'
import { PaginaTesouraria } from '../features/tesouraria/PaginaTesouraria'
import { AdminUmps } from '../features/umps/AdminUmps'
import { LayoutInterno } from './layouts/LayoutInterno'
import { LayoutPublico } from './layouts/LayoutPublico'
import { NaoEncontrado } from './NaoEncontrado'

export const router = createBrowserRouter([
  {
    element: <LayoutPublico />,
    children: [
      { index: true, element: <PaginaInicial /> },
      { path: 'federacao', element: <PaginaFederacao /> },
      { path: 'umps', element: <PaginaUmps /> },
      { path: 'secretarias', element: <PaginaEmConstrucao titulo="Secretarias" /> },
      { path: 'eventos', element: <PaginaEventos /> },
      { path: 'downloads', element: <PaginaDownloads /> },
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
          { path: 'admin/umps', element: <AdminUmps /> },
          { path: 'admin/emails', element: <PainelEmails /> },
          { path: 'diretoria', element: <PaginaDiretoria /> },
          { path: 'socios', element: <PaginaSocios /> },
          { path: 'tesouraria', element: <PaginaTesouraria /> },
          { path: 'contribuicoes', element: <PaginaContribuicoes /> },
          { path: 'per-capita', element: <PaginaPerCapita /> },
          { path: 'programacoes', element: <PaginaProgramacoes /> },
          { path: 'documentos', element: <PaginaDocumentos /> },
          { path: 'envios', element: <PaginaEnvios /> },
        ],
      },
    ],
  },
])
