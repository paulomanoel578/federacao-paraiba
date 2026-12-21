import { expect, test, type Page } from '@playwright/test'

import { entrarComo } from './auxiliares.ts'

// Fluxos com várias contas (e o Vite compilando a frio no primeiro acesso).
test.describe.configure({ timeout: 90_000 })

const hoje = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Fortaleza' }).format(new Date())

async function sair(page: Page) {
  await page.context().clearCookies()
  await page.evaluate(() => localStorage.clear())
}

test('federação define e congela o per capita; a UMP registra o repasse; a federação confirma', async ({ page }) => {
  await entrarComo(page, 'tesoureiro.fed@exemplo.test')
  await page.getByRole('main').getByRole('link', { name: /^Per capita/ }).click()
  const cartao = page.locator('div').filter({ has: page.getByRole('heading', { name: /federação$/ }) }).last()
  await expect(cartao).toBeVisible()

  // Roda numa base nova (db reset + semear): o congelamento não se desfaz.
  test.skip(await page.getByText(/^Congelado em/).isVisible(), 'per capita do ano já congelado; rode após npm run db:reset')

  if (await page.getByRole('button', { name: 'Definir o per capita' }).isVisible()) {
    await page.getByRole('button', { name: 'Definir o per capita' }).click()
    const form = page.getByRole('form', { name: /^Per capita de/ })
    await form.getByLabel('Valor por sócio (R$)').fill('15,00')
    await form.getByLabel('Data de corte').fill(hoje)
    await form.getByLabel('Prazo do repasse').fill(hoje)
    await form.getByRole('button', { name: 'Salvar' }).click()
  }
  await page.getByRole('button', { name: 'Congelar e calcular' }).click()
  const tabela = page.getByRole('table', { name: 'Repasses das UMPs' })
  const linhaA = tabela.getByRole('row').filter({ hasText: 'UMP Mandacaru' })
  await expect(linhaA).toContainText('Pendente')
  await expect(tabela.getByText('UMP Memorial')).toHaveCount(0)

  // Tesoureiro da UMP registra o repasse (saída na tesouraria).
  await sair(page)
  await entrarComo(page, 'tesoureiro.a@exemplo.test')
  await page.goto('/app/per-capita')
  await page.getByRole('button', { name: 'Registrar repasse' }).click()
  await page.getByRole('button', { name: 'Confirmar repasse' }).click()
  await expect(page.getByText('Registrado pela UMP')).toBeVisible()
  await page.goto('/app/tesouraria')
  await expect(page.getByRole('region', { name: 'Lançamentos' }).getByText(/Per capita \d{4} à federação \(3 sócios\)/)).toBeVisible()

  // Federação confirma o recebimento.
  await sair(page)
  await entrarComo(page, 'tesoureiro.fed@exemplo.test')
  await page.goto('/app/per-capita')
  const linha = page.getByRole('table', { name: 'Repasses das UMPs' }).getByRole('row').filter({ hasText: 'UMP Mandacaru' })
  await linha.getByRole('button', { name: 'Confirmar recebimento' }).click()
  await expect(linha).toContainText('Confirmado')
})
