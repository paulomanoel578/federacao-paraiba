import { expect, test } from '@playwright/test'

import { aceitarTermoSeAparecer, entrarPorEmail } from './auxiliares.ts'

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
