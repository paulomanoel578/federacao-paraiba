import { expect, test, type Page } from '@playwright/test'

import { entrarComo } from './auxiliares.ts'

test.describe.configure({ timeout: 90_000 })

// PDF mínimo fictício (só o cabeçalho importa para a checagem de tipo).
const pdf = (texto: string) => ({
  name: 'arquivo.pdf',
  mimeType: 'application/pdf',
  buffer: Buffer.from(`%PDF-1.4\n% ${texto}\n%%EOF\n`),
})

async function sair(page: Page) {
  await page.context().clearCookies()
  await page.evaluate(() => localStorage.clear())
}

test('admin publica o GTSI e um documento interno; Downloads mostra só o público', async ({ page }) => {
  const sufixo = Date.now()
  const interno = `Modelo interno E2E ${sufixo}`

  await entrarComo(page, 'admin@exemplo.test')
  await page.getByRole('main').getByRole('link', { name: 'Documentos e GTSI' }).click()

  await page.getByRole('button', { name: 'Novo documento' }).click()
  const form = page.getByRole('form', { name: 'Documento' })
  await form.getByLabel('Versão (opcional)').fill(`E2E ${sufixo}`)
  await form.getByLabel('Data da versão').fill('2026-12-01')
  await form.getByLabel('Arquivo', { exact: true }).setInputFiles(pdf('gtsi ficticio'))
  await form.getByRole('button', { name: 'Publicar' }).click()
  await expect(form).toHaveCount(0)
  const gtsi = page.getByRole('tabpanel', { name: 'GTSI' })
  await expect(gtsi).toContainText(`versão E2E ${sufixo}`)
  await expect(gtsi.getByRole('link', { name: 'Abrir' }).first()).toHaveAttribute('href', /token=/)

  await page.getByRole('tab', { name: 'Biblioteca' }).click()
  await page.getByRole('button', { name: 'Novo documento' }).click()
  await form.getByLabel('Título').fill(interno)
  await form.getByLabel('Categoria').fill('Modelos')
  await form.getByLabel('Arquivo', { exact: true }).setInputFiles(pdf('modelo'))
  await form.getByRole('button', { name: 'Publicar' }).click()
  await expect(page.getByRole('tabpanel', { name: 'Biblioteca' })).toContainText(interno)

  await sair(page)
  await page.goto('/downloads')
  await expect(page.getByText(`versão E2E ${sufixo}`)).toBeVisible()
  await expect(page.getByRole('link', { name: 'Abrir' }).first()).toHaveAttribute('href', /token=/)
  await expect(page.getByText(interno)).toHaveCount(0)
})

test('UMP envia, a federação devolve, a UMP reenvia e outra UMP não vê', async ({ page }) => {
  const titulo = `Relatório E2E ${Date.now()}`

  await entrarComo(page, 'secretario.a@exemplo.test')
  await page.getByRole('main').getByRole('link', { name: 'Envios à federação' }).click()
  await page.getByRole('button', { name: 'Novo envio' }).click()
  const form = page.getByRole('form', { name: 'Envio' })
  await form.getByLabel('Título').fill(titulo)
  await form.getByLabel('Ano de referência (opcional)').fill('2026')
  await form.getByLabel('Arquivo').setInputFiles(pdf('relatorio'))
  await form.getByRole('button', { name: 'Enviar à federação' }).click()
  await expect(form).toHaveCount(0)
  const lista = page.getByRole('list', { name: 'Envios' })
  await expect(lista.getByRole('listitem').filter({ hasText: titulo })).toContainText('Aguardando a federação')

  // Admin devolve com observação
  await sair(page)
  await entrarComo(page, 'admin@exemplo.test')
  await page.goto('/app/envios')
  const item = page.getByRole('list', { name: 'Envios' }).getByRole('listitem').filter({ hasText: titulo })
  await item.getByRole('button', { name: 'Devolver com observação' }).click()
  await item.getByLabel('Motivo da devolução').fill('Falta a assinatura fictícia')
  await item.getByRole('button', { name: 'Devolver', exact: true }).click()
  await expect(item).toContainText('Devolvido')
  await expect(item).toContainText('Falta a assinatura fictícia')

  // Outra UMP não vê
  await sair(page)
  await entrarComo(page, 'tesoureiro.b@exemplo.test')
  await page.goto('/app/envios')
  await expect(page.getByRole('heading', { name: 'Envios à federação' })).toBeVisible()
  await expect(page.getByText(titulo)).toHaveCount(0)

  // Presidente da UMP A reenvia
  await sair(page)
  await entrarComo(page, 'presidente.a@exemplo.test')
  await page.goto('/app/envios')
  const devolvido = page.getByRole('list', { name: 'Envios' }).getByRole('listitem').filter({ hasText: titulo }).first()
  await devolvido.getByRole('button', { name: 'Enviar de novo' }).click()
  await expect(form).toContainText('Falta a assinatura fictícia')
  await form.getByLabel('Arquivo').setInputFiles(pdf('relatorio assinado'))
  await form.getByRole('button', { name: 'Enviar à federação' }).click()
  await expect(form).toHaveCount(0)
  await expect(page.getByRole('list', { name: 'Envios' }).getByRole('listitem').filter({ hasText: titulo })).toHaveCount(2)
  await expect(page.getByRole('button', { name: 'Enviar de novo' })).toHaveCount(0)
})
