import { createBrowserRouter, Navigate } from 'react-router'

import { GuardaApp } from '../features/auth/GuardaApp'
import { PaginaEntrar } from '../features/auth/PaginaEntrar'
import { RetornoGoogle } from '../features/auth/RetornoGoogle'
import { PaginaDownloads } from '../features/documentos/PaginaDownloads'
import { PaginaEventos } from '../features/programacoes/PaginaEventos'
import { PaginaContato } from '../features/publico/PaginaContato'
import { PaginaFederacao } from '../features/publico/PaginaFederacao'
import { PaginaInicial } from '../features/publico/PaginaInicial'
import { PaginaUmp } from '../features/publico/PaginaUmp'
import { PaginaUmps } from '../features/publico/PaginaUmps'
import { LayoutInterno } from './layouts/LayoutInterno'
import { LayoutPublico } from './layouts/LayoutPublico'
import { NaoEncontrado } from './NaoEncontrado'

// Telas internas carregadas sob demanda: o site público (e o celular de quem só visita) não baixa a tesouraria,
// os relatórios em PDF etc.
const sob = <T,>(carregar: () => Promise<T>, nome: keyof T) => async () => ({
  Component: (await carregar())[nome] as React.ComponentType,
})

export const router = createBrowserRouter([
  {
    element: <LayoutPublico />,
    children: [
      { index: true, element: <PaginaInicial /> },
      { path: 'federacao', element: <PaginaFederacao /> },
      { path: 'umps', element: <PaginaUmps /> },
      { path: 'umps/:id', element: <PaginaUmp /> },
      // Endereço antigo: as secretarias ficam em A Federação.
      { path: 'secretarias', element: <Navigate to="/federacao" replace /> },
      { path: 'eventos', element: <PaginaEventos /> },
      { path: 'downloads', element: <PaginaDownloads /> },
      { path: 'contato', element: <PaginaContato /> },
      { path: '*', element: <NaoEncontrado /> },
    ],
  },
  { path: 'entrar', element: <PaginaEntrar /> },
  { path: 'entrar/google', element: <RetornoGoogle /> },
  {
    path: 'app',
    element: <LayoutInterno />,
    children: [
      {
        element: <GuardaApp />,
        children: [
          { index: true, lazy: sob(() => import('../features/auth/Painel'), 'Painel') },
          { path: 'admin/usuarios', lazy: sob(() => import('../features/admin/PainelUsuarios'), 'PainelUsuarios') },
          { path: 'admin/umps', lazy: sob(() => import('../features/umps/AdminUmps'), 'AdminUmps') },
          { path: 'admin/emails', lazy: sob(() => import('../features/emails/PainelEmails'), 'PainelEmails') },
          { path: 'admin/site', lazy: sob(() => import('../features/publico/EditarSite'), 'EditarSite') },
          { path: 'diretoria', lazy: sob(() => import('../features/diretoria/PaginaDiretoria'), 'PaginaDiretoria') },
          { path: 'socios', lazy: sob(() => import('../features/socios/PaginaSocios'), 'PaginaSocios') },
          { path: 'tesouraria', lazy: sob(() => import('../features/tesouraria/PaginaTesouraria'), 'PaginaTesouraria') },
          {
            path: 'contribuicoes',
            lazy: sob(() => import('../features/contribuicoes/PaginaContribuicoes'), 'PaginaContribuicoes'),
          },
          { path: 'per-capita', lazy: sob(() => import('../features/percapita/PaginaPerCapita'), 'PaginaPerCapita') },
          {
            path: 'programacoes',
            lazy: sob(() => import('../features/programacoes/PaginaProgramacoes'), 'PaginaProgramacoes'),
          },
          { path: 'documentos', lazy: sob(() => import('../features/documentos/PaginaDocumentos'), 'PaginaDocumentos') },
          { path: 'envios', lazy: sob(() => import('../features/envios/PaginaEnvios'), 'PaginaEnvios') },
        ],
      },
    ],
  },
])
