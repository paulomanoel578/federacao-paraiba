import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'

import { entrarComo } from './auxiliares.ts'

test.describe.configure({ timeout: 90_000 })

const MANDACARU = '11111111-1111-4111-8111-111111111111'

async function semViolacoes(page: Page, rotulo: string) {
  const r = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze()
  const resumo = r.violations.map((v) => `${v.id} (${v.impact}): ${v.nodes.map((n) => n.target.join(' ')).slice(0, 3).join(' | ')}`)
  expect(resumo, `acessibilidade em ${rotulo}`).toEqual([])
}

const publicas: [string, RegExp][] = [
  ['/', /^Federação Paraíba de Mocidades$/],
  ['/federacao', /^A Federação \|/],
  ['/umps', /^UMPs \|/],
  [`/umps/${MANDACARU}`, /^UMP Mandacaru \|/],
  ['/eventos', /^Eventos \|/],
  ['/downloads', /^Downloads \|/],
  ['/contato', /^Contato \|/],
  ['/entrar', /^Entrar \|/],
  ['/pagina-que-nao-existe', /^Página não encontrada \|/],
]

for (const [caminho, titulo] of publicas) {
  test(`página pública ${caminho}: título e acessibilidade`, async ({ page }) => {
    await page.goto(caminho)
    await expect(page).toHaveTitle(titulo)
    await expect(page.getByText('Carregando…')).toHaveCount(0)
    await semViolacoes(page, caminho)
  })
}

test('secretarias ficam em A Federação, só quando houver', async ({ page }) => {
  await page.goto('/secretarias')
  await expect(page).toHaveURL(/\/federacao$/)
  await expect(page.getByRole('heading', { name: 'Diretoria', exact: true })).toBeVisible()
  await expect(page.getByRole('link', { name: 'Secretarias' })).toHaveCount(0)

  const membro = (id: string, nome: string, cargo: string) => ({
    id, nome, cargo, ump_id: null, ordem: 1, instagram: null, foto_path: null,
    gestao_inicio: '2026-01-01', gestao_fim: null, publicar: true, consentimento_em: null,
  })
  let membros = [membro('a', 'Pessoa Fictícia Mesa', '1º Secretário')]
  await page.route('**/rest/v1/diretorias*', (r) => r.fulfill({ json: membros }))
  await page.reload()
  await expect(page.getByText('Pessoa Fictícia Mesa')).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Secretarias' })).toHaveCount(0)

  membros = [...membros, membro('b', 'Pessoa Fictícia Missões', 'Secretária de Missões')]
  await page.reload()
  const secao = page.locator('section').filter({ has: page.getByRole('heading', { name: 'Secretarias' }) })
  await expect(secao.getByText('Pessoa Fictícia Missões')).toBeVisible()
  await expect(secao.getByText('Pessoa Fictícia Mesa')).toHaveCount(0)
  await expect(page.getByText('Pessoa Fictícia Missões')).toHaveCount(1)
  await semViolacoes(page, '/federacao com secretarias')
})

test('telas internas principais sem violações de acessibilidade', async ({ page }) => {
  await entrarComo(page, 'admin@exemplo.test')
  for (const caminho of ['/app', '/app/admin/usuarios', '/app/documentos', '/app/envios', '/app/admin/site', '/app/admin/emails']) {
    await page.goto(caminho)
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
    await expect(page.getByText('Carregando…')).toHaveCount(0)
    await semViolacoes(page, caminho)
  }
  await page.context().clearCookies()
  await page.evaluate(() => localStorage.clear())
  await entrarComo(page, 'tesoureiro.a@exemplo.test')
  for (const caminho of ['/app/tesouraria', '/app/contribuicoes', '/app/per-capita', '/app/programacoes']) {
    await page.goto(caminho)
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
    await expect(page.getByText('Carregando…')).toHaveCount(0)
    await semViolacoes(page, caminho)
  }
})

test('admin edita o texto Sobre e o contato; o site público mostra', async ({ page }) => {
  const marca = `Texto institucional fictício E2E ${Date.now()}.`
  await entrarComo(page, 'admin@exemplo.test')
  await page.getByRole('link', { name: 'Site público' }).last().click()
  const form = page.getByRole('form', { name: 'Site público' })
  await form.getByLabel('Sobre a Federação').fill(`${marca}\n\nSegundo parágrafo fictício.`)
  await form.getByLabel('Instagram da federação').fill('@federacao.ficticia')
  await form.getByRole('button', { name: 'Salvar' }).click()
  await expect(page.getByRole('status')).toHaveText('Site atualizado.')

  await page.goto('/federacao')
  await expect(page.getByText(marca)).toBeVisible()
  await expect(page.getByText('Segundo parágrafo fictício.')).toBeVisible()
  await page.goto('/')
  await expect(page.getByText(marca)).toBeVisible()
  await page.goto('/contato')
  await expect(page.getByRole('main').getByRole('link', { name: '@federacao.ficticia' })).toHaveAttribute('href', 'https://instagram.com/federacao.ficticia')
})

test('mapa leva à página da UMP; pular para o conteúdo funciona pelo teclado', async ({ page }) => {
  await page.goto(`/umps/${MANDACARU}`)
  await expect(page.getByRole('heading', { level: 1, name: 'UMP Mandacaru' })).toBeVisible()
  await expect(page.getByRole('link', { name: 'Voltar ao mapa' })).toBeVisible()
  await page.keyboard.press('Tab')
  const pular = page.getByRole('link', { name: 'Pular para o conteúdo' })
  await expect(pular).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(page.locator('#conteudo')).toBeFocused()
})
