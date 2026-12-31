import { defineConfig, devices } from '@playwright/test'

// Estes usam os mesmos sócios e o mesmo exercício da UMP Mandacaru: um arquivo por vez.
const emFila = /(contribuicoes|percapita|socios|tesouraria)\.spec\.ts$/

// Fluxos de ponta a ponta contra o Supabase LOCAL com as contas fictícias
// (`npm run db:start` e `npm run semear:local` antes).
export default defineConfig({
  testDir: './e2e',
  fullyParallel: false,
  retries: 0,
  reporter: 'list',
  use: {
    baseURL: 'http://localhost:5173',
    locale: 'pt-BR',
    timezoneId: 'America/Fortaleza',
    trace: 'retain-on-failure',
  },
  projects: [
    { name: 'celular', testIgnore: emFila, use: { ...devices['Pixel 7'] } },
    { name: 'celular-em-fila', testMatch: emFila, workers: 1, use: { ...devices['Pixel 7'] } },
  ],
  webServer: {
    command: 'npm run dev -- --port 5173 --strictPort',
    url: 'http://localhost:5173',
    reuseExistingServer: true,
  },
})
