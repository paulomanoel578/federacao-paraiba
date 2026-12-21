import { expect, test, type Page } from '@playwright/test'

import { entrarComo } from './auxiliares.ts'

test.describe.configure({ timeout: 90_000 })

// PNG 1x1 válido (vira WebP comprimido no navegador).
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64')

async function sair(page: Page) {
  await page.context().clearCookies()
  await page.evaluate(() => localStorage.clear())
}

async function criar(page: Page, titulo: string, visibilidade: 'Interna' | 'Pública (site)', comImagem = false) {
  await page.getByRole('button', { name: 'Nova programação' }).click()
  const form = page.getByRole('form', { name: 'Programação' })
  await form.getByLabel('Título').fill(titulo)
  await form.getByLabel(visibilidade).check()
  await form.getByLabel('Término').fill('21:00')
  await form.getByLabel('Local').fill('Templo fictício')
  if (comImagem) {
    await form.getByLabel('Imagem (opcional)').setInputFiles({ name: 'cartaz.png', mimeType: 'image/png', buffer: PNG })
    await expect(form.locator('img')).toBeVisible()
  }
  await form.getByRole('button', { name: 'Salvar' }).click()
  await expect(form).toHaveCount(0)
}

test('secretário cria programações; a interna não aparece sem login nem para outra UMP', async ({ page }) => {
  const sufixo = Date.now()
  const interna = `Reunião interna E2E ${sufixo}`
  const publica = `Culto aberto E2E ${sufixo}`

  await entrarComo(page, 'secretario.a@exemplo.test')
  await page.getByRole('main').getByRole('link', { name: /^Programações/ }).click()
  await expect(page.getByRole('heading', { name: 'Programações', exact: true })).toBeVisible()
  await criar(page, interna, 'Interna')
  await criar(page, publica, 'Pública (site)', true)

  const lista = page.getByRole('list', { name: 'Programações' })
  await expect(lista.getByRole('listitem').filter({ hasText: interna })).toContainText('Interna')
  const itemPublico = lista.getByRole('listitem').filter({ hasText: publica })
  await expect(itemPublico).toContainText('Pública')
  await expect(itemPublico.locator('img')).toBeVisible()

  // Calendário: o dia de hoje mostra as programações.
  await page.getByRole('button', { name: 'Calendário' }).click()
  const calendario = page.getByRole('table', { name: /^Calendário de/ })
  await expect(calendario.getByRole('button', { name: /: [1-9]\d* programação\(ões\)$/ }).first()).toBeVisible()
  await page.getByRole('button', { name: 'Lista' }).click()

  // Cancelar mantém na agenda com a marca.
  await lista.getByRole('listitem').filter({ hasText: interna }).getByRole('button', { name: 'Cancelar programação' }).click()
  await expect(lista.getByRole('listitem').filter({ hasText: interna })).toContainText('Cancelada')

  // Secretário vê a conta do sócio ligada ao cadastro (semear:local).
  await page.goto('/app/socios')
  await expect(page.getByRole('list', { name: 'Contas de sócios' }).getByLabel(/Ana Fictícia/)).toHaveValue(/.+/)

  // Sem login: só a pública, com imagem.
  await sair(page)
  await page.goto('/eventos')
  const eventos = page.getByRole('list', { name: 'Próximas programações' })
  await expect(eventos.getByRole('listitem').filter({ hasText: publica }).locator('img')).toBeVisible()
  await expect(page.getByText(interna)).toHaveCount(0)

  // Outra UMP: vê a pública, não a interna.
  await entrarComo(page, 'tesoureiro.b@exemplo.test')
  await page.goto('/app/programacoes')
  await expect(page.getByText(publica)).toBeVisible()
  await expect(page.getByText(interna)).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Nova programação' })).toHaveCount(0)
})
