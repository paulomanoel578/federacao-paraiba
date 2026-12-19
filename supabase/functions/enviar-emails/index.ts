// Edge Function: envia o lote pendente da fila de e-mails. Chamada pelo pg_cron (a cada 5 minutos) com o
// cabeçalho x-segredo. Segredos (somente nos secrets do Supabase):
//   EMAIL_CRON_SEGREDO          o mesmo guardado no Vault como `emails_segredo`
//   EMAIL_PROVEDOR              apps_script | teste (padrão: teste, que não envia nada)
//   EMAIL_APPS_SCRIPT_URL       URL do app da Web do Apps Script (Gmail da federação)
//   EMAIL_APPS_SCRIPT_SEGREDO   o mesmo da propriedade SEGREDO do script
//   APP_URL                     endereço público do app, para os links
// Logs: só contagens. Nunca endereços nem conteúdo.
import { createClient } from 'npm:@supabase/supabase-js@2'

import { processarFila, provedorAppsScript, provedorTeste, type ItemFila, type Resultado } from '../_shared/emails.ts'

function iguais(a: string, b: string) {
  const x = new TextEncoder().encode(a)
  const y = new TextEncoder().encode(b)
  if (x.length !== y.length) return false
  let d = 0
  for (let i = 0; i < x.length; i++) d |= x[i] ^ y[i]
  return d === 0
}

Deno.serve(async (req) => {
  const segredo = Deno.env.get('EMAIL_CRON_SEGREDO') ?? ''
  if (req.method !== 'POST' || segredo.length < 16 || !iguais(req.headers.get('x-segredo') ?? '', segredo)) {
    return new Response('Não autorizado', { status: 401 })
  }

  const banco = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
    auth: { persistSession: false },
  })
  const provedor = Deno.env.get('EMAIL_PROVEDOR') ?? 'teste'
  const enviar =
    provedor === 'apps_script'
      ? provedorAppsScript(Deno.env.get('EMAIL_APPS_SCRIPT_URL') ?? '', Deno.env.get('EMAIL_APPS_SCRIPT_SEGREDO') ?? '')
      : provedorTeste()

  try {
    const contagem = await processarFila({
      appUrl: Deno.env.get('APP_URL') ?? 'http://localhost:5173',
      enviar,
      reservar: async (limite) => {
        const { data, error } = await banco.rpc('reservar_emails', { p_limite: limite })
        if (error) throw new Error(`reservar_emails: ${error.code}`)
        return (data ?? []) as ItemFila[]
      },
      concluir: async (id, r: Resultado) => {
        const { error } = await banco.rpc('concluir_email', {
          p_id: id,
          p_resultado: r.resultado,
          p_erro: r.resultado === 'enviado' ? undefined : r.erro,
        })
        if (error) throw new Error(`concluir_email: ${error.code}`)
      },
    })
    console.log(JSON.stringify({ provedor, ...contagem }))
    return Response.json(contagem)
  } catch (e) {
    console.error(e instanceof Error ? e.message : 'falha')
    return new Response('Falha ao processar a fila', { status: 500 })
  }
})
