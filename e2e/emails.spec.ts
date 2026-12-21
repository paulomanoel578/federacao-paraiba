import { expect, test } from '@playwright/test'

import { entrarComo } from './auxiliares.ts'

test.describe.configure({ timeout: 90_000 })

test('admin acompanha a fila de e-mails; secretário não vê a fila', async ({ page }) => {
  await entrarComo(page, 'admin@exemplo.test')
  await page.getByRole('main').getByRole('link', { name: 'E-mails automáticos' }).click()
  await expect(page.getByRole('heading', { name: 'E-mails automáticos' })).toBeVisible()
  // A semeadura ativa contas fictícias: os avisos de "acesso liberado" entram na fila (ou já saíram).
  const total = page.locator('dd')
  await expect(total).toHaveCount(4)
  const numeros = (await total.allTextContents()).map(Number)
  expect(numeros.reduce((a, b) => a + b, 0)).toBeGreaterThan(0)

  await page.context().clearCookies()
  await page.evaluate(() => localStorage.clear())
  await entrarComo(page, 'secretario.a@exemplo.test')
  await expect(page.getByRole('link', { name: 'E-mails automáticos' })).toHaveCount(0)
  await page.goto('/app/admin/emails')
  await expect(page.getByText('Nenhuma falha.')).toBeVisible()
  await expect(page.locator('dd').first()).toHaveText('0')
})
