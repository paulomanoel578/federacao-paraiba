import { describe, expect, it } from 'vitest'

import { detectarArquivo, formatarTamanho, nomeArquivo } from './arquivos'

const bytes = (...b: number[]) => new Uint8Array(b)
const PDF = bytes(0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x37)
const PNG = bytes(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a)
const JPG = bytes(0xff, 0xd8, 0xff, 0xe0, 0, 0, 0, 0)
const ZIP = bytes(0x50, 0x4b, 0x03, 0x04, 0, 0, 0, 0)

describe('detectarArquivo', () => {
  it('reconhece pelos bytes, não pelo nome', () => {
    expect(detectarArquivo(PDF, 'relatorio.png', ['pdf', 'png'])).toBe('pdf')
    expect(detectarArquivo(PNG, 'foto.pdf', ['pdf', 'png'])).toBe('png')
    expect(detectarArquivo(JPG, 'foto.jpeg', ['jpg'])).toBe('jpg')
  })
  it('Office exige bytes de ZIP e a extensão certa', () => {
    expect(detectarArquivo(ZIP, 'Estatística.XLSX', ['xlsx'])).toBe('xlsx')
    expect(detectarArquivo(ZIP, 'slides.pptx', ['pdf', 'pptx'])).toBe('pptx')
    expect(detectarArquivo(ZIP, 'pacote.zip', ['docx', 'xlsx'])).toBeNull()
    expect(detectarArquivo(PDF, 'falso.docx', ['docx'])).toBeNull()
  })
  it('recusa o que não está na lista aceita', () => {
    expect(detectarArquivo(PNG, 'gtsi.png', ['pdf'])).toBeNull()
    expect(detectarArquivo(bytes(0x4d, 0x5a, 0, 0), 'programa.pdf', ['pdf'])).toBeNull()
  })
})

describe('formatarTamanho e nomeArquivo', () => {
  it('formata em KB e MB', () => {
    expect(formatarTamanho(2048)).toBe('2 KB')
    expect(formatarTamanho(100)).toBe('1 KB')
    expect(formatarTamanho(1572864)).toBe('1,5 MB')
  })
  it('gera nome de arquivo sem acento nem espaço', () => {
    expect(nomeArquivo('UMP Mandacaru Relatório anual 2026')).toBe('ump-mandacaru-relatorio-anual-2026')
    expect(nomeArquivo('!!!')).toBe('arquivo')
  })
})
