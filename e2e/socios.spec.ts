import { expect, test } from '@playwright/test'

import { entrarComo } from './auxiliares.ts'

const mesAtual = Number(new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Fortaleza', month: 'numeric' }).format(new Date()))

test('secretário da UMP A gerencia sócios e não vê os da UMP B', async ({ page }) => {
  const sufixo = Date.now()
  await entrarComo(page, 'secretario.a@exemplo.test')
  await page.getByRole('main').getByRole('link', { name: /^Sócios/ }).click()
  const lista = page.getByRole('list', { name: 'Lista de sócios' })

  // Isolamento: Fábio é da UMP Cabedelo (seed).
  await expect(lista).toContainText('Ana Fictícia da Silva')
  await expect(page.getByText('Fábio Fictício Nunes')).toHaveCount(0)
  await expect(page.getByRole('heading', { name: /^Aniversariantes de/ })).toBeVisible()
  if (mesAtual === 12) await expect(page.getByText(/05\/12 Ana Fictícia da Silva/)).toBeVisible()

  // Cadastro com aviso de faixa etária (avisa, mas salva).
  const nome = `Sócio E2E ${sufixo}`
  await page.getByRole('button', { name: 'Novo sócio' }).click()
  const form = page.getByRole('form', { name: 'Novo sócio' })
  await form.getByLabel('Nome', { exact: true }).fill(nome)
  await form.getByLabel('Data de nascimento').fill('1980-05-10')
  await expect(form.getByText(/Acima da faixa de referência/)).toBeVisible()
  await form.getByLabel('Data de admissão').fill('2026-01-10')
  await form.getByRole('button', { name: 'Salvar' }).click()
  const item = lista.getByRole('listitem').filter({ hasText: nome })
  await expect(item).toContainText('Acima da faixa de referência')

  // Desligamento: sai da lista de arrolados, aparece em desligados.
  await item.getByRole('button', { name: 'Editar' }).click()
  await item.getByLabel('Situação').selectOption('desligado')
  await item.getByLabel('Data de desligamento').fill('2026-12-01')
  await item.getByRole('button', { name: 'Salvar' }).click()
  await expect(lista.getByText(nome)).toHaveCount(0)
  await page.getByLabel('Situação', { exact: true }).selectOption('desligado')
  await expect(lista.getByRole('listitem').filter({ hasText: nome })).toContainText('Desligado em 01/12/2026')
  await page.getByLabel('Situação', { exact: true }).selectOption('arrolado')

  // Importação por CSV: com erro não grava; corrigido, grava tudo.
  await page.getByRole('button', { name: 'Importar CSV' }).click()
  const arquivo = page.getByLabel('Arquivo CSV')
  const cabecalho = 'nome;data_nascimento;categoria;admitido_em;telefone;email\n'
  await arquivo.setInputFiles({
    name: 'socios.csv',
    mimeType: 'text/csv',
    buffer: Buffer.from(cabecalho + `Importado Um ${sufixo};31/02/2001;ativo;01/01/2020;;\n`),
  })
  await expect(page.getByText(/Linha 2: data de nascimento inválida/)).toBeVisible()
  await expect(page.getByRole('button', { name: /^Importar \d/ })).toBeDisabled()
  await arquivo.setInputFiles({
    name: 'socios.csv',
    mimeType: 'text/csv',
    buffer: Buffer.from(
      cabecalho + `Importado Um ${sufixo};28/02/2001;ativo;01/01/2020;;\nImportada Dois ${sufixo};15/07/1990;cooperador;01/03/2015;;\n`,
    ),
  })
  await expect(page.getByText('2 sócios no arquivo, todos válidos.')).toBeVisible()
  await page.getByRole('button', { name: 'Importar 2 sócios' }).click()
  await expect(lista).toContainText(`Importado Um ${sufixo}`)
  await expect(lista).toContainText(`Importada Dois ${sufixo}`)
})

test('tesoureiro da UMP B só lê os sócios da própria UMP', async ({ page }) => {
  await entrarComo(page, 'tesoureiro.b@exemplo.test')
  await page.getByRole('main').getByRole('link', { name: /^Sócios/ }).click()
  await expect(page.getByRole('list', { name: 'Lista de sócios' })).toContainText('Fábio Fictício Nunes')
  await expect(page.getByText('Ana Fictícia da Silva')).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Novo sócio' })).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Editar' })).toHaveCount(0)
})

test('federação vê só totais, sem nomes', async ({ page }) => {
  await entrarComo(page, 'admin@exemplo.test')
  await expect(page.getByRole('link', { name: /^Sócios/ })).toHaveCount(0)
  const totais = page.getByRole('table').filter({ hasText: 'Cooperadores' })
  await expect(totais).toContainText('UMP Mandacaru')
  await expect(totais).toContainText('Total')
  await expect(page.getByText('Ana Fictícia da Silva')).toHaveCount(0)
  await expect(page.getByRole('heading', { name: 'Faixa etária de referência' })).toBeVisible()
})
