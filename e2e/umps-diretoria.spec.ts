import { expect, test } from '@playwright/test'

import { entrarComo } from './auxiliares.ts'

// PNG 1x1 (fictício) para testar o envio de imagem.
const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
  'base64',
)

test('mapa público: marcadores nas cidades certas e Memorial como desativada', async ({ page }) => {
  await page.goto('/umps')
  const mapa = page.locator('svg:has(g[data-municipio])')
  await expect(mapa.locator('g[data-municipio="João Pessoa"]')).toHaveCount(1)
  await expect(mapa.locator('g[data-municipio="Cabedelo"]')).toHaveCount(1)
  await expect(mapa.locator('g[data-municipio="Cajazeiras"]')).toHaveCount(0)

  // Tocar no marcador lista as UMPs ativas da cidade.
  await mapa.locator('g[data-municipio="João Pessoa"] circle').nth(1).click()
  const painel = page.locator('[aria-live="polite"]').filter({ hasText: 'João Pessoa' })
  await expect(painel).toContainText('UMP Mandacaru')
  await expect(painel).not.toContainText('UMP Memorial')

  // Versão em lista e desativadas.
  await expect(page.getByRole('button', { name: /João Pessoa.*UMP Mandacaru/ })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'UMPs desativadas' })).toBeVisible()
  await expect(page.getByRole('listitem').filter({ hasText: 'UMP Memorial' })).toContainText('Desativada')
})

test('admin cria UMP com logo, ela aparece no mapa e some ao desativar', async ({ page, browser }) => {
  const nome = `UMP E2E ${Date.now()}`
  await entrarComo(page, 'admin@exemplo.test')
  await page.getByRole('main').getByRole('link', { name: /^UMPs/ }).click()
  await page.getByRole('button', { name: 'Nova UMP' }).click()
  const form = page.getByRole('form', { name: 'Nova UMP' })
  await form.getByLabel('Nome', { exact: true }).fill(nome)
  await form.getByLabel('Cidade').selectOption({ label: 'Cruz do Espírito Santo' })
  await form.getByLabel('Instagram').fill('@ump.e2e')
  await form.getByLabel('Logo').setInputFiles({ name: 'logo.png', mimeType: 'image/png', buffer: PNG })
  await form.getByRole('button', { name: 'Salvar' }).click()
  const cartao = page.getByRole('listitem').filter({ hasText: nome })
  await expect(cartao).toContainText('Cruz do Espírito Santo')
  await expect(cartao.locator('img')).toHaveAttribute('src', /\/storage\/v1\/object\/public\/publico\/umps\/.+\.webp$/)

  const publico = await (await browser.newContext()).newPage()
  await publico.goto('/umps')
  await expect(publico.getByRole('button', { name: new RegExp(`Cruz do Espírito Santo.*${nome}`) })).toBeVisible()

  await cartao.getByRole('button', { name: 'Desativar' }).click()
  await cartao.getByRole('button', { name: 'Confirmar desativação' }).click()
  await expect(cartao).toContainText('Desativada')
  await expect(cartao.getByRole('button', { name: 'Editar' })).toHaveCount(0)

  await publico.reload()
  await expect(publico.getByRole('button', { name: new RegExp(nome) })).toHaveCount(0)
  await expect(publico.getByRole('listitem').filter({ hasText: nome })).toContainText('Desativada')
})

test('presidente gerencia a diretoria da própria UMP; site mostra só quem consentiu', async ({ page, browser }) => {
  const nome = `Membro E2E ${Date.now()}`
  await entrarComo(page, 'presidente.a@exemplo.test')
  await page.getByRole('main').getByRole('link', { name: /^Diretoria/ }).click()
  // Presidente só edita a própria UMP: não há seletor de escopo.
  await expect(page.getByLabel('De')).toHaveCount(0)

  await page.getByRole('button', { name: 'Adicionar membro' }).click()
  const form = page.getByRole('form', { name: 'Novo membro' })
  await form.getByLabel('Nome', { exact: true }).fill(nome)
  await form.getByLabel('Cargo', { exact: true }).fill('Tesoureiro')
  await expect(form.getByLabel('Foto (opcional)')).toBeDisabled()
  await form.getByLabel(/consentiu/).check()
  await expect(form.getByLabel('Foto (opcional)')).toBeEnabled()
  await form.getByLabel('Foto (opcional)').setInputFiles({ name: 'foto.png', mimeType: 'image/png', buffer: PNG })
  await form.getByRole('button', { name: 'Salvar' }).click()
  const item = page.getByRole('listitem').filter({ hasText: nome })
  await expect(item).toContainText('Publicado no site (com consentimento)')
  await expect(item.locator('img')).toHaveAttribute('src', /\/publico\/diretorias\/11111111-1111-4111-8111-111111111111\/.+\.webp$/)

  // Retirar o consentimento tira do site e apaga a foto.
  await item.getByRole('button', { name: 'Editar' }).click()
  await item.getByLabel(/consentiu/).uncheck()
  await item.getByRole('button', { name: 'Salvar' }).click()
  await expect(item).toContainText('Não publicado')
  await expect(item.locator('img')).toHaveCount(0)

  // Diretoria pública da federação: só quem consentiu (seed fictício).
  const publico = await (await browser.newContext()).newPage()
  await publico.goto('/federacao')
  await expect(publico.getByRole('heading', { name: 'Pessoa Fictícia Um' })).toBeVisible()
  await expect(publico.getByRole('heading', { name: 'Pessoa Fictícia Dois' })).toBeVisible()
  await expect(publico.getByText('Pessoa Fictícia Três')).toHaveCount(0)
})
