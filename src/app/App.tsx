import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { RouterProvider } from 'react-router'

import { AuthProvider } from '../features/auth/AuthProvider'
import { AvisoAtualizacao } from '../features/pwa/AvisoAtualizacao'
import { router } from './router'

const queryClient = new QueryClient({
  defaultOptions: { queries: { staleTime: 60_000, retry: 1 } },
})

export function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <RouterProvider router={router} />
        <AvisoAtualizacao />
      </AuthProvider>
    </QueryClientProvider>
  )
}
