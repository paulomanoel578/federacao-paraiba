import { expect, test, type Page } from '@playwright/test'

const SENHA = 'senha-local-123'

async function entrarPorEmail(page: Page, email: string, criar = false) {
  await page.goto('/entrar')
  if (criar) await page.getByRole('button', { name: 'Criar conta de teste' }).click()
  await page.getByRole('textbox', { name: 'E-mail' }).fill(email)
  await page.getByLabel('Senha', { exact: true }).fill(SENHA)
  await page.getByRole('button', { name: criar ? 'Criar conta de teste' : 'Entrar por e-mail' }).first().click()
}

/** Contas fictícias podem ainda não ter aceitado o termo (aceite é sempre ato do próprio usuário). */
async function aceitarTermoSeAparecer(page: Page) {
  const termo = page.getByRole('heading', { name: 'Termo de privacidade' })
  const painel = page.getByRole('heading', { name: /^Olá/ })
  await expect(termo.or(painel)).toBeVisible()
  if (await termo.isVisible()) {
    await page.getByLabel(/Li e concordo/).check()
    await page.getByRole('button', { name: 'Aceitar e continuar' }).click()
    await expect(painel).toBeVisible()
  }
}

test('novo usuário aceita o termo, espera, é alocado pelo admin e entra', async ({ browser }) => {
  const email = `e2e-${Date.now()}@exemplo.test`

  // 1. Usuário novo: termo -> tela de espera.
  const usuario = await (await browser.newContext()).newPage()
  await entrarPorEmail(usuario, email, true)
  await expect(usuario.getByRole('heading', { name: 'Termo de privacidade' })).toBeVisible()
  const aceitar = usuario.getByRole('button', { name: 'Aceitar e continuar' })
  await expect(aceitar).toBeDisabled()
  await usuario.getByLabel(/Li e concordo/).check()
  await aceitar.click()
  await expect(usuario.getByRole('heading', { name: 'Aguardando liberação' })).toBeVisible()
  await expect(usuario.getByText('Seus papéis')).toHaveCount(0)

  // 2. Admin aloca como secretário da UMP Mandacaru.
  const admin = await (await browser.newContext()).newPage()
  await entrarPorEmail(admin, 'admin@exemplo.test')
  await aceitarTermoSeAparecer(admin)
  await admin.getByRole('link', { name: /Usuários e papéis/ }).click()
  const cartao = admin.getByRole('listitem').filter({ hasText: email })
  await cartao.getByLabel('Papel', { exact: true }).selectOption('secretario_ump')
  await cartao.getByLabel('UMP', { exact: true }).selectOption({ label: 'UMP Mandacaru (João Pessoa)' })
  await cartao.getByRole('button', { name: 'Atribuir papel' }).click()
  await expect(admin.getByRole('listitem').filter({ hasText: email })).toContainText('Secretário da UMP · UMP Mandacaru')

  // 3. O usuário recarrega e chega ao painel com o papel.
  await usuario.reload()
  await expect(usuario.getByText('Seus papéis')).toBeVisible()
  await expect(usuario.getByText('Secretário da UMP')).toBeVisible()
  await expect(usuario.getByText('UMP Mandacaru')).toBeVisible()
  await expect(usuario.getByRole('link', { name: /Usuários e papéis/ })).toHaveCount(0)

  // 4. A tela de admin, aberta direto, não mostra dados a quem não é admin.
  await usuario.goto('/app/admin/usuarios')
  await expect(usuario.getByRole('alert')).toContainText('Acesso restrito')
})
