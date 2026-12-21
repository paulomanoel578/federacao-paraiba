import { expect, test, type Page } from '@playwright/test'

import { entrarComo } from './auxiliares.ts'

// Fluxos com várias contas (e o Vite compilando a frio no primeiro acesso).
test.describe.configure({ timeout: 90_000 })

const hoje = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Fortaleza' }).format(new Date())

async function sair(page: Page) {
  await page.context().clearCookies()
  await page.evaluate(() => localStorage.clear())
}

/** A baixa precisa do exercício do ano aberto. */
async function garantirExercicioAberto(page: Page) {
  await page.goto('/app/tesouraria')
  const abrir = page.getByRole('button', { name: /^Abrir \d{4}$/ })
  const resumo = page.getByRole('heading', { name: /^Resumo de \d{4}$/ })
  await expect(abrir.or(resumo)).toBeVisible()
  if (await abrir.isVisible()) {
    await page.getByLabel('Saldo inicial (R$)').fill('0,00')
    await abrir.click()
  }
  await expect(resumo).toBeVisible()
}

test('tesoureiro define a mensalidade, gera cobranças e dá baixa; a entrada aparece na tesouraria e o sócio vê a situação', async ({ page }) => {
  await entrarComo(page, 'tesoureiro.a@exemplo.test')
  await garantirExercicioAberto(page)

  await page.goto('/app')
  await page.getByRole('main').getByRole('link', { name: /^Contribuições/ }).click()
  await expect(page.getByRole('heading', { name: 'Contribuições', exact: true })).toBeVisible()

  const definir = page.getByRole('button', { name: 'Definir' })
  const alterar = page.getByRole('button', { name: 'Alterar' })
  await expect(definir.or(alterar)).toBeVisible()
  if (await definir.isVisible()) {
    await definir.click()
    const form = page.getByRole('form', { name: 'Contribuição da UMP' })
    await form.getByLabel('Valor (R$)').fill('10,00')
    await form.getByLabel('Vale a partir de').fill(hoje.slice(0, 7))
    await form.getByRole('button', { name: 'Salvar' }).click()
  }
  await expect(page.getByText(/Mensalidade de R\$\s?10,00/).first()).toBeVisible()

  await page.getByRole('button', { name: 'Gerar cobranças' }).click()
  await expect(page.getByText(/cobrança\(s\) gerada\(s\)|Nenhuma cobrança nova/)).toBeVisible()

  const lista = page.getByRole('list', { name: 'Cobranças da competência' })
  const ana = lista.getByRole('listitem').filter({ hasText: 'Ana Fictícia da Silva' })
  await expect(ana).toBeVisible()
  // A desligada não recebe cobrança; a cooperadora recebe (decisão de 19/12/2026).
  await expect(lista.getByText('Elisa Fictícia Melo')).toHaveCount(0)
  await expect(lista.getByText('Carla Fictícia Lima')).toBeVisible()

  if (await ana.getByRole('button', { name: 'Dar baixa' }).isVisible()) {
    await ana.getByRole('button', { name: 'Dar baixa' }).click()
    await ana.getByRole('button', { name: 'Confirmar baixa' }).click()
  }
  await expect(ana).toContainText('Paga')

  // A baixa virou entrada na tesouraria, sem digitar de novo.
  const competencia = `${hoje.slice(5, 7)}/${hoje.slice(0, 4)}`
  await page.goto('/app/tesouraria')
  await expect(
    page.getByRole('region', { name: 'Lançamentos' }).getByRole('listitem').filter({ hasText: `Mensalidade ${competencia} - Ana Fictícia da Silva` }).first(),
  ).toContainText('R$ 10,00')

  // O sócio vê a própria situação.
  await sair(page)
  await entrarComo(page, 'socio.a@exemplo.test')
  const minha = page.getByRole('list', { name: 'Minhas cobranças' })
  await expect(minha.getByRole('listitem').filter({ hasText: competencia })).toContainText('Paga')
  await expect(page.getByRole('link', { name: /^Contribuições/ })).toHaveCount(0)
})

test('tesoureiro da UMP B não vê cobranças da UMP A', async ({ page }) => {
  await entrarComo(page, 'tesoureiro.b@exemplo.test')
  await page.goto('/app/contribuicoes')
  await expect(page.getByRole('heading', { name: 'Contribuições', exact: true })).toBeVisible()
  await expect(page.getByText('Ana Fictícia da Silva')).toHaveCount(0)
})
