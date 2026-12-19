// Conta as linhas de cada tabela num data.sql gerado com --use-copy (blocos COPY ... FROM stdin; ... \.).
import { readFileSync } from 'node:fs'

const texto = readFileSync(process.argv[2], 'utf8')
const contagem = {}
let atual = null
for (const linha of texto.split('\n')) {
  if (atual) {
    if (linha === '\\.') atual = null
    else contagem[atual]++
    continue
  }
  const m = /^COPY ("?[\w]+"?\."?[\w]+"?) /.exec(linha)
  if (m) {
    atual = m[1].replaceAll('"', '')
    contagem[atual] = 0
  }
}
console.log(JSON.stringify(contagem))
