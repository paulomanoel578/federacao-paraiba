// Textos dos e-mails e o processamento da fila. Sem APIs do Deno: testado pelo Vitest e usado pela Edge Function.
// Regra: só o aviso e o link. Nada de dados de sócios, observações internas ou anexos.

export type Modelo =
  | 'usuario_pendente'
  | 'usuario_alocado'
  | 'usuario_recusado'
  | 'envio_novo'
  | 'envio_respondido'
  | 'repasse_registrado'
  | 'repasse_confirmado'
  | 'per_capita_prazo'

export type Dados = Record<string, unknown>
export type Email = { assunto: string; texto: string; html: string }
export type Mensagem = Email & { para: string }

/** Resultado do provedor: enviado; erro (tentar de novo depois); limite (cota diária esgotada). */
export type Resultado = { resultado: 'enviado' } | { resultado: 'erro' | 'limite'; erro: string }

/** Interface única de envio: trocar de provedor (Apps Script, Resend) não mexe nas regras. */
export type EnviarEmail = (m: Mensagem) => Promise<Resultado>

const TIPOS_ENVIO: Record<string, string> = {
  relatorio_anual: 'relatório anual',
  estatistica: 'folha de estatística',
  oficio: 'ofício',
  outro: 'documento',
}

export function escapar(v: unknown): string {
  return String(v ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

/** "2027-04-30" -> "30/04/2027" */
function dataBR(iso: unknown): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(iso ?? ''))
  return m ? `${m[3]}/${m[2]}/${m[1]}` : ''
}

function texto(v: unknown): string {
  return String(v ?? '').replace(/[\r\n]+/g, ' ').trim()
}

/**
 * Nome vindo da conta Google: qualquer pessoa escolhe o seu. Sem endereços nem símbolos e curto, para o aviso
 * enviado aos administradores não servir de isca (link clicável num e-mail legítimo da federação).
 */
export function nomeSeguro(v: unknown): string {
  return texto(v)
    .replace(/[^\p{L}\p{M}\s'-]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 60)
    .trim()
}

type Conteudo = { assunto: string; paragrafos: string[]; acao: string; caminho: string }

function conteudo(modelo: Modelo, d: Dados): Conteudo {
  switch (modelo) {
    case 'usuario_pendente':
      return {
        assunto: 'Novo acesso aguardando liberação',
        paragrafos: [
          `${nomeSeguro(d.nome) || 'Uma pessoa'} entrou no app e aguarda a definição de UMP e papel.`,
        ],
        acao: 'Ver usuários',
        caminho: '/app/admin/usuarios',
      }
    case 'usuario_alocado':
      return {
        assunto: 'Seu acesso foi liberado',
        paragrafos: ['Seu acesso ao app da Federação Paraíba de Mocidades foi liberado.'],
        acao: 'Entrar no app',
        caminho: '/app',
      }
    case 'usuario_recusado':
      return {
        assunto: 'Pedido de acesso não aprovado',
        paragrafos: [
          'Seu pedido de acesso ao app da Federação Paraíba de Mocidades não foi aprovado.',
          'Se acha que foi um engano, procure a diretoria da sua UMP.',
        ],
        acao: 'Abrir o site',
        caminho: '/',
      }
    case 'envio_novo':
      return {
        assunto: `Novo envio: ${texto(d.ump)}`,
        paragrafos: [`A ${texto(d.ump)} enviou um ${TIPOS_ENVIO[texto(d.tipo)] ?? 'documento'} à federação: “${texto(d.titulo)}”.`],
        acao: 'Ver envios',
        caminho: '/app/envios',
      }
    case 'envio_respondido': {
      const devolvido = d.status === 'devolvido'
      return {
        assunto: devolvido ? `Envio devolvido: ${texto(d.titulo)}` : `Envio recebido: ${texto(d.titulo)}`,
        paragrafos: [
          devolvido
            ? `A federação devolveu o envio “${texto(d.titulo)}” da ${texto(d.ump)}. Veja o motivo no app e envie de novo.`
            : `A federação recebeu o envio “${texto(d.titulo)}” da ${texto(d.ump)}.`,
        ],
        acao: 'Ver envios',
        caminho: '/app/envios',
      }
    }
    case 'repasse_registrado':
      return {
        assunto: `Repasse do per capita ${texto(d.ano)}: ${texto(d.ump)}`,
        paragrafos: [`A ${texto(d.ump)} registrou o repasse do per capita de ${texto(d.ano)}. Confira o comprovante e confirme o recebimento.`],
        acao: 'Ver repasses',
        caminho: '/app/per-capita',
      }
    case 'repasse_confirmado':
      return {
        assunto: `Repasse do per capita ${texto(d.ano)} confirmado`,
        paragrafos: [`A federação confirmou o recebimento do per capita de ${texto(d.ano)} da ${texto(d.ump)}.`],
        acao: 'Ver per capita',
        caminho: '/app/per-capita',
      }
    case 'per_capita_prazo': {
      const dias = Number(d.dias)
      const quando = dias <= 0 ? 'vence hoje' : dias === 1 ? 'vence amanhã' : `vence em ${dias} dias`
      return {
        assunto: `Per capita ${texto(d.ano)}: prazo ${quando}`,
        paragrafos: [
          `O repasse do per capita de ${texto(d.ano)} da ${texto(d.ump)} ${quando} (${dataBR(d.prazo)}).`,
          'Se o repasse já foi feito, registre-o no app com o comprovante.',
        ],
        acao: 'Ver per capita',
        caminho: '/app/per-capita',
      }
    }
  }
}

export function montarEmail(modelo: Modelo, dados: Dados, appUrl: string): Email {
  const c = conteudo(modelo, dados)
  const link = appUrl.replace(/\/+$/, '') + c.caminho
  const rodape = 'Aviso automático do app da Federação Paraíba de Mocidades. Não responda a este e-mail.'
  const texto = [...c.paragrafos, '', `${c.acao}: ${link}`, '', rodape].join('\n')
  const html = `<!doctype html><html lang="pt-BR"><body style="margin:0;background:#F5F6F8;font-family:Arial,sans-serif;color:#3D3D3D">
<div style="max-width:560px;margin:0 auto;padding:24px">
<div style="background:#FFFFFF;border-radius:12px;padding:24px;border-top:4px solid #D6001C">
<p style="margin:0 0 16px;color:#002F6C;font-weight:bold;font-size:16px">Federação Paraíba de Mocidades</p>
<h1 style="margin:0 0 16px;color:#002F6C;font-size:20px">${escapar(c.assunto)}</h1>
${c.paragrafos.map((p) => `<p style="margin:0 0 12px;line-height:1.5">${escapar(p)}</p>`).join('\n')}
<p style="margin:24px 0 0"><a href="${escapar(link)}" style="background:#D6001C;color:#FFFFFF;text-decoration:none;padding:12px 20px;border-radius:6px;font-weight:bold;display:inline-block">${escapar(c.acao)}</a></p>
</div>
<p style="font-size:12px;color:#6b6b6b;margin:16px 0 0">${escapar(rodape)}</p>
</div></body></html>`
  return { assunto: c.assunto, texto, html }
}

export type ItemFila = { id: string; destinatario: string; modelo: Modelo; dados: Dados }

export type Dependencias = {
  reservar: (limite: number) => Promise<ItemFila[]>
  concluir: (id: string, r: Resultado) => Promise<void>
  enviar: EnviarEmail
  appUrl: string
  limite?: number
}

/**
 * Processa um lote: monta, envia e conclui cada item. Ao bater na cota diária, devolve à fila o que sobrou
 * sem tentar (o provedor recusaria do mesmo jeito).
 */
export async function processarFila(dep: Dependencias) {
  const itens = await dep.reservar(dep.limite ?? 20)
  const contagem = { enviado: 0, erro: 0, limite: 0 }
  let semCota = false
  for (const item of itens) {
    let r: Resultado
    if (semCota) {
      r = { resultado: 'limite', erro: 'Cota diária do provedor atingida' }
    } else {
      try {
        r = await dep.enviar({ para: item.destinatario, ...montarEmail(item.modelo, item.dados ?? {}, dep.appUrl) })
      } catch (e) {
        r = { resultado: 'erro', erro: e instanceof Error ? e.message : String(e) }
      }
    }
    if (r.resultado === 'limite') semCota = true
    contagem[r.resultado]++
    await dep.concluir(item.id, r)
  }
  return contagem
}

/** Provedor Apps Script (Gmail da federação). O script responde { ok, limite?, erro? }. */
export function provedorAppsScript(url: string, segredo: string, f: typeof fetch = fetch): EnviarEmail {
  return async (m) => {
    const resp = await f(url, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ segredo, para: m.para, assunto: m.assunto, texto: m.texto, html: m.html }),
      redirect: 'follow',
    })
    if (!resp.ok) return { resultado: 'erro', erro: `Provedor respondeu ${resp.status}` }
    let corpo: { ok?: boolean; limite?: boolean; erro?: string }
    try {
      corpo = await resp.json()
    } catch {
      return { resultado: 'erro', erro: 'Resposta inválida do provedor' }
    }
    if (corpo.ok) return { resultado: 'enviado' }
    if (corpo.limite) return { resultado: 'limite', erro: 'Cota diária do provedor atingida' }
    return { resultado: 'erro', erro: String(corpo.erro ?? 'Falha no provedor').slice(0, 300) }
  }
}

/** Provedor de teste (local): não envia nada; guarda as mensagens em memória. */
export function provedorTeste(caixa: Mensagem[] = []): EnviarEmail {
  return async (m) => {
    caixa.push(m)
    return { resultado: 'enviado' }
  }
}
