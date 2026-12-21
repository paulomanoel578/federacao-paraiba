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
  await admin.getByRole('main').getByRole('link', { name: /Usuários e papéis/ }).click()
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

  // 5. Admin edita o papel sem encerrar; cancelar não muda nada.
  const vinculo = admin.getByRole('listitem').filter({ hasText: email })
  await vinculo.getByRole('button', { name: 'Editar' }).click()
  await expect(vinculo.getByLabel('Papel', { exact: true })).toHaveValue('secretario_ump')
  await vinculo.getByRole('button', { name: 'Cancelar' }).click()
  await expect(vinculo).toContainText('Secretário da UMP · UMP Mandacaru')
  await vinculo.getByRole('button', { name: 'Editar' }).click()
  await vinculo.getByLabel('Papel', { exact: true }).selectOption('tesoureiro_ump')
  await vinculo.getByRole('button', { name: 'Salvar' }).click()
  await expect(vinculo).toContainText('Tesoureiro da UMP · UMP Mandacaru')
  await expect(vinculo.getByRole('button', { name: 'Salvar' })).toHaveCount(0)

  // 6. Sem nenhum papel, a pessoa ainda pode receber outro.
  await vinculo.getByRole('button', { name: 'Encerrar' }).click()
  await expect(vinculo).toHaveCount(0)
  await admin.getByLabel('Pessoa').selectOption({ label: email })
  const adicionar = admin.getByRole('form', { name: 'Adicionar papel' })
  await adicionar.getByLabel('Papel', { exact: true }).selectOption('mesa_federacao')
  await adicionar.getByRole('button', { name: 'Adicionar' }).click()
  await expect(vinculo).toContainText('Mesa da federação · Federação')
  await usuario.goto('/app')
  await expect(usuario.getByText('Mesa da federação')).toBeVisible()
})
