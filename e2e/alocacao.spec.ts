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
  // O painel do admin avisa que há acesso a liberar, e o menu mostra o número de pendências.
  await expect(admin.getByRole('status').filter({ hasText: 'Acessos pendentes' })).toContainText(/aguardam? liberação/)
  await expect(admin.getByRole('main').getByRole('link', { name: /^Usuários e papéis.* \d+ pendências?$/ })).toBeVisible()
  await admin.getByRole('link', { name: 'Resolver agora' }).click()
  await expect(admin.getByRole('heading', { name: 'Usuários e papéis' })).toBeVisible()
  const cartao = admin.getByRole('listitem').filter({ hasText: email })
  await cartao.getByLabel('Papel', { exact: true }).selectOption('secretario_ump')
  await cartao.getByLabel('UMP', { exact: true }).selectOption({ label: 'UMP Mandacaru (João Pessoa)' })
  await cartao.getByRole('button', { name: 'Atribuir papel' }).click()
  await expect(admin.getByRole('listitem').filter({ hasText: email })).toContainText('Secretário da UMP · UMP Mandacaru')

  // 3. O usuário recarrega e chega ao painel com o papel.
  await usuario.reload()
  await expect(usuario.getByText('Seus papéis')).toBeVisible()
  await expect(usuario.getByText('Secretário da UMP')).toBeVisible()
  await expect(usuario.getByText('UMP Mandacaru').first()).toBeVisible()
  await expect(usuario.getByRole('link', { name: /Usuários e papéis/ })).toHaveCount(0)

  // 4. A tela de admin, aberta direto, não mostra dados a quem não é admin.
  await usuario.goto('/app/admin/usuarios')
  await expect(usuario.getByRole('alert')).toContainText('Acesso restrito')

  // 5. O cargo trouxe junto o papel de sócio; admin edita o cargo sem encerrar, e cancelar não muda nada.
  const pessoa = admin.getByRole('listitem').filter({ hasText: email })
  await expect(pessoa).toContainText('Sócio · UMP Mandacaru')
  await pessoa.getByRole('button', { name: 'Editar Secretário da UMP' }).click()
  await expect(pessoa.getByLabel('Papel', { exact: true })).toHaveValue('secretario_ump')
  await pessoa.getByRole('button', { name: 'Cancelar' }).click()
  await expect(pessoa).toContainText('Secretário da UMP · UMP Mandacaru')
  await pessoa.getByRole('button', { name: 'Editar Secretário da UMP' }).click()
  await pessoa.getByLabel('Papel', { exact: true }).selectOption('tesoureiro_ump')
  await pessoa.getByRole('button', { name: 'Salvar' }).click()
  await expect(pessoa).toContainText('Tesoureiro da UMP · UMP Mandacaru')
  await expect(pessoa.getByRole('button', { name: 'Salvar' })).toHaveCount(0)

  // 6. Acumula um papel na federação.
  await pessoa.getByRole('button', { name: 'Adicionar papel' }).click()
  await pessoa.getByLabel('Papel', { exact: true }).selectOption('mesa_federacao')
  await expect(pessoa.getByLabel(/Também é sócio/)).toHaveCount(0)
  await pessoa.getByRole('button', { name: 'Adicionar', exact: true }).click()
  await expect(pessoa).toContainText('Mesa da federação · Federação')
  await usuario.goto('/app')
  for (const papel of ['Tesoureiro da UMP', 'Sócio', 'Mesa da federação']) {
    await expect(usuario.getByText(papel, { exact: true }).first()).toBeVisible()
  }

  // 7. Sem nenhum papel, a pessoa continua na lista e pode receber outro.
  for (const papel of ['Tesoureiro da UMP', 'Sócio', 'Mesa da federação']) {
    await pessoa.getByRole('button', { name: `Encerrar ${papel}` }).click()
    await expect(pessoa.getByRole('button', { name: `Encerrar ${papel}` })).toHaveCount(0)
  }
  await expect(pessoa).toContainText('Sem papel no momento')
  await expect(pessoa.getByRole('button', { name: 'Adicionar papel' })).toBeVisible()
})

test('admin dá e tira os próprios papéis, menos o de administrador', async ({ page }) => {
  await entrarPorEmail(page, 'admin@exemplo.test')
  await aceitarTermoSeAparecer(page)
  await page.getByRole('main').getByRole('link', { name: /Usuários e papéis/ }).click()
  await page.getByLabel('Buscar por nome ou e-mail').fill('admin@exemplo.test')
  const eu = page.getByRole('listitem').filter({ hasText: 'admin@exemplo.test' })
  await expect(eu).toContainText('(você)')
  await expect(eu.getByRole('button', { name: 'Encerrar Administrador da federação' })).toHaveCount(0)

  await eu.getByRole('button', { name: 'Adicionar papel' }).click()
  await eu.getByLabel('Papel', { exact: true }).selectOption('presidente_ump')
  await eu.getByLabel('UMP', { exact: true }).selectOption({ label: 'UMP Cabedelo (Cabedelo)' })
  await expect(eu.getByLabel(/Também é sócio/)).toBeChecked()
  await eu.getByRole('button', { name: 'Adicionar', exact: true }).click()
  await expect(eu).toContainText('Presidente da UMP · UMP Cabedelo')
  await expect(eu).toContainText('Sócio · UMP Cabedelo')

  // Desfaz, para não interferir nos outros testes.
  for (const papel of ['Presidente da UMP', 'Sócio']) {
    await eu.getByRole('button', { name: `Encerrar ${papel}` }).click()
    await expect(eu.getByRole('button', { name: `Encerrar ${papel}` })).toHaveCount(0)
  }
  await expect(eu).toContainText('Administrador da federação')
})
