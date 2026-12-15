import { expect, type Page } from '@playwright/test'

export const SENHA = 'senha-local-123'

export async function entrarPorEmail(page: Page, email: string, criar = false) {
  await page.goto('/entrar')
  if (criar) await page.getByRole('button', { name: 'Criar conta de teste' }).click()
  await page.getByRole('textbox', { name: 'E-mail' }).fill(email)
  await page.getByLabel('Senha', { exact: true }).fill(SENHA)
  await page.getByRole('button', { name: criar ? 'Criar conta de teste' : 'Entrar por e-mail' }).first().click()
}

/** Contas fictícias podem ainda não ter aceitado o termo (aceite é sempre ato do próprio usuário). */
export async function aceitarTermoSeAparecer(page: Page) {
  const termo = page.getByRole('heading', { name: 'Termo de privacidade' })
  const painel = page.getByRole('heading', { name: /^Olá/ })
  await expect(termo.or(painel)).toBeVisible()
  if (await termo.isVisible()) {
    await page.getByLabel(/Li e concordo/).check()
    await page.getByRole('button', { name: 'Aceitar e continuar' }).click()
    await expect(painel).toBeVisible()
  }
}

export async function entrarComo(page: Page, email: string) {
  await entrarPorEmail(page, email)
  await aceitarTermoSeAparecer(page)
}
