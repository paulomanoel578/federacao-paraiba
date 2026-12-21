import { readFile } from 'node:fs/promises'

import { expect, test } from '@playwright/test'
import { strFromU8, unzipSync } from 'fflate'

import { entrarComo } from './auxiliares.ts'

// PDF mínimo fictício (só o cabeçalho importa para a checagem de tipo).
const PDF = Buffer.from('%PDF-1.4\n% comprovante fictício\n%%EOF\n')
// PNG 1x1 válido (vira JPEG comprimido no navegador).
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64')

test('tesoureiro lança, anexa, baixa com o código, estorna, fecha; admin reabre', async ({ page }) => {
  const sufixo = Date.now()
  await entrarComo(page, 'tesoureiro.a@exemplo.test')
  await page.getByRole('main').getByRole('link', { name: /^Tesouraria/ }).click()
  await expect(page.getByRole('heading', { name: 'Tesouraria', exact: true })).toBeVisible()

  // Abre o exercício do ano, se ainda não foi aberto.
  const abrir = page.getByRole('button', { name: /^Abrir \d{4}$/ })
  const resumo = page.getByRole('heading', { name: /^Resumo de \d{4}$/ })
  await expect(abrir.or(resumo)).toBeVisible()
  if (await abrir.isVisible()) {
    await page.getByLabel('Saldo inicial (R$)').fill('100,00')
    await abrir.click()
  }
  await expect(resumo).toBeVisible()

  // Entrada com comprovante PDF.
  const descricao = `Oferta E2E ${sufixo}`
  await page.getByRole('button', { name: 'Novo lançamento' }).click()
  const form = page.getByRole('form', { name: 'Novo lançamento' })
  await form.getByLabel('Valor (R$)').fill('25,50')
  await form.getByLabel('Categoria').selectOption({ label: 'Ofertas' })
  await form.getByLabel('Descrição').fill(descricao)
  await form.getByLabel(/^Comprovantes/).setInputFiles({ name: 'recibo-qualquer-nome.pdf', mimeType: 'application/pdf', buffer: PDF })
  await form.getByRole('button', { name: 'Registrar' }).click()

  const lista = page.getByRole('region', { name: 'Lançamentos' })
  const item = lista.getByRole('listitem').filter({ hasText: descricao })
  await expect(item).toContainText('R$ 25,50')
  const codigo = (await item.locator('.font-mono').innerText()).trim()
  expect(codigo).toMatch(/^\d{3,}$/)

  // O comprovante é baixado com o nome do código (ex.: 601.pdf).
  const download = page.waitForEvent('download')
  await item.getByRole('button', { name: `Baixar ${codigo}.pdf` }).click()
  expect((await download).suggestedFilename()).toBe(`${codigo}.pdf`)

  // Segundo anexo depois: imagem comprimida para JPEG, nome com sufixo.
  await item.getByLabel('Anexar comprovante').setInputFiles({ name: 'foto.png', mimeType: 'image/png', buffer: PNG })
  await expect(item.getByRole('button', { name: `Baixar ${codigo}-2.jpg` })).toBeVisible()

  // Zip com todos os comprovantes do ano, renomeados e separados por mês, mais o LEIA-ME.
  const downloadZip = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Comprovantes (.zip)' }).click()
  const zip = await downloadZip
  expect(zip.suggestedFilename()).toMatch(/^comprovantes-tesouraria-.*-\d{4}\.zip$/)
  const conteudo = unzipSync(new Uint8Array(await readFile((await zip.path())!)))
  const nomes = Object.keys(conteudo)
  const esperado = (sufixoArquivo: string) =>
    nomes.some((n) => n.includes(`/${sufixoArquivo} - `) && n.includes(`Entrada - ${descricao} - R$ 25,50`))
  expect(esperado(codigo)).toBe(true)
  expect(nomes.some((n) => n.includes(`/${codigo}-2 - `) && n.endsWith('.jpg'))).toBe(true)
  expect(strFromU8(conteudo['LEIA-ME.txt'])).toContain('Comprovantes da tesouraria')

  // Estorno com motivo: gera novo lançamento e marca o original.
  await item.getByRole('button', { name: 'Estornar' }).click()
  await item.getByLabel('Motivo do estorno').fill('lançado por engano')
  await item.getByRole('button', { name: 'Confirmar estorno' }).click()
  await expect(item).toContainText('estornado')
  await expect(lista.getByRole('listitem').filter({ hasText: `Estorno de ${codigo}` })).toContainText(`estorno do ${codigo}`)
  await expect(item.getByRole('button', { name: 'Estornar' })).toHaveCount(0)

  // Fecha o ano: some o botão de novo lançamento.
  await page.getByRole('button', { name: 'Fechar o ano' }).click()
  await page.getByRole('button', { name: 'Confirmar fechamento' }).click()
  await expect(page.getByText(/fechado em .*Não aceita novos lançamentos/)).toBeVisible()
  await expect(page.getByRole('button', { name: 'Novo lançamento' })).toHaveCount(0)

  // Admin não vê lançamentos, só totais, e reabre com motivo.
  await page.context().clearCookies()
  await page.evaluate(() => localStorage.clear())
  await entrarComo(page, 'admin@exemplo.test')
  await expect(page.getByRole('link', { name: /^Tesouraria/ })).toHaveCount(0)
  const tabela = page.getByRole('table', { name: 'Tesouraria das UMPs' })
  const linha = tabela.getByRole('row').filter({ hasText: 'UMP Mandacaru' })
  await expect(linha).toContainText('fechado')
  await linha.getByRole('button', { name: 'Reabrir' }).click()
  await linha.getByLabel(/Motivo da reabertura/).fill('teste de ponta a ponta')
  await linha.getByRole('button', { name: 'Confirmar reabertura' }).click()
  await expect(linha).toContainText('aberto')
  await expect(page.getByText(descricao)).toHaveCount(0)
})

test('tesoureiro da UMP B não vê a tesouraria da UMP A', async ({ page }) => {
  await entrarComo(page, 'tesoureiro.b@exemplo.test')
  await page.getByRole('main').getByRole('link', { name: /^Tesouraria/ }).click()
  await expect(page.getByRole('heading', { name: 'Tesouraria', exact: true })).toBeVisible()
  await expect(page.getByText(/Oferta (E2E|fictícia)/)).toHaveCount(0)
  await expect(page.getByLabel('UMP', { exact: true })).toHaveCount(0)
})
