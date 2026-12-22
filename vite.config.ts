import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'
import { defineConfig } from 'vitest/config'

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      // A pessoa escolhe quando atualizar (aviso "Nova versão disponível").
      registerType: 'prompt',
      includeAssets: ['marca/pwa/apple-touch-icon.png', 'marca/icone-app.png'],
      manifest: {
        name: 'Federação Paraíba de Mocidades',
        short_name: 'Federação PB',
        description: 'UMPs, programações e gestão da Federação Paraíba de Mocidades.',
        lang: 'pt-BR',
        // Identidade do app já instalado (era o start_url antigo). Não mudar: viraria outro app no celular.
        id: '/app',
        // Abre na página inicial pública; a área interna fica no botão do cabeçalho.
        start_url: '/',
        scope: '/',
        display: 'standalone',
        orientation: 'portrait',
        theme_color: '#000225',
        background_color: '#F5F6F8',
        icons: [
          { src: '/marca/pwa/icone-192.png', sizes: '192x192', type: 'image/png' },
          { src: '/marca/pwa/icone-512.png', sizes: '512x512', type: 'image/png' },
          { src: '/marca/pwa/icone-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        // Só a "casca" do app (código, estilos, fontes e marca). Nenhuma resposta do Supabase é guardada no
        // aparelho: as chamadas vão a outro domínio e não há runtimeCaching (dados pessoais não ficam no celular).
        globPatterns: ['**/*.{js,css,html,woff2}', 'marca/*.{webp,svg}', 'marca/pwa/*.png'],
        navigateFallback: '/index.html',
        cleanupOutdatedCaches: true,
      },
      devOptions: { enabled: false },
    }),
  ],
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: ['./src/test/setup.ts'],
    include: ['src/**/*.test.{ts,tsx}', 'supabase/functions/_shared/**/*.test.ts'],
  },
})
