/**
 * Envio de e-mails do app da Federação Paraíba de Mocidades pelo Gmail da conta institucional.
 * Instalação: ver scripts/apps-script/LEIA-ME.md. Este código não guarda nem registra destinatários ou conteúdo.
 *
 * Recebe POST com { segredo, para, assunto, texto, html } e responde { ok } ou { ok: false, limite | erro }.
 * O segredo fica em Propriedades do script (chave SEGREDO), nunca no código.
 */
var NOME_REMETENTE = 'Federação Paraíba de Mocidades';

function doPost(e) {
  try {
    var pedido = JSON.parse(e.postData.contents);
    var segredo = PropertiesService.getScriptProperties().getProperty('SEGREDO');
    if (!segredo || segredo.length < 16 || pedido.segredo !== segredo) {
      return responder({ ok: false, erro: 'não autorizado' });
    }
    if (!/^[^@\s]+@[^@\s]+$/.test(pedido.para || '')) {
      return responder({ ok: false, erro: 'destinatário inválido' });
    }
    if (MailApp.getRemainingDailyQuota() < 1) {
      return responder({ ok: false, limite: true });
    }
    MailApp.sendEmail({
      to: pedido.para,
      subject: String(pedido.assunto || '').slice(0, 200),
      body: String(pedido.texto || ''),
      htmlBody: String(pedido.html || ''),
      name: NOME_REMETENTE,
    });
    return responder({ ok: true });
  } catch (err) {
    var mensagem = String(err && err.message ? err.message : err);
    if (/limit|quota|cota/i.test(mensagem)) return responder({ ok: false, limite: true });
    return responder({ ok: false, erro: mensagem.slice(0, 200) });
  }
}

function responder(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

/** Rodar uma vez pelo editor para autorizar o envio e ver a cota restante do dia. */
function testarAutorizacao() {
  Logger.log('Cota restante hoje: ' + MailApp.getRemainingDailyQuota());
}
