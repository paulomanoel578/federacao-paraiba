# Envio de e-mails pelo Gmail da federação (Google Apps Script)

Gratuito, sem domínio próprio. Limite do Gmail comum: cerca de 100 destinatários por dia (o excedente fica na fila e
sai no dia seguinte, às 8h). Fazer **logado na conta institucional** `federacaoparaibaump@gmail.com`.

## 1. Criar o script
1. Abra https://script.google.com e clique em **Novo projeto**. Renomeie para `E-mails do app`.
2. Apague o conteúdo de `Código.gs` e cole o de `scripts/apps-script/Codigo.gs`. Salve.
3. Engrenagem (**Configurações do projeto**) > **Propriedades do script** > **Adicionar**:
   chave `SEGREDO`, valor = uma senha longa gerada (o Claude gera e mostra; ela também vai para o Supabase).
4. Volte ao editor, escolha a função `testarAutorizacao` e clique em **Executar**. Autorize o acesso ao Gmail
   (a tela "app não verificado" é esperada: **Avançado** > **Acessar E-mails do app**).

## 2. Publicar como app da Web
1. **Implantar** > **Nova implantação** > tipo **App da Web**.
2. Executar como: **Eu** (a conta institucional). Quem pode acessar: **Qualquer pessoa**.
   (O acesso é protegido pelo `SEGREDO`; sem ele, o script não envia nada.)
3. Copie a **URL do app da Web** (termina em `/exec`).

## 3. Configurar no Supabase (feito na Fase 10, com o projeto no ar)
Secrets da Edge Function (`npx supabase secrets set ...`):
- `EMAIL_PROVEDOR=apps_script`
- `EMAIL_APPS_SCRIPT_URL=<URL /exec>`
- `EMAIL_APPS_SCRIPT_SEGREDO=<o mesmo SEGREDO do script>`
- `EMAIL_CRON_SEGREDO=<outra senha longa>`
- `APP_URL=<endereço público do app>`

No SQL Editor do Supabase (guarda no Vault, criptografado):
```sql
select vault.create_secret('https://<projeto>.supabase.co/functions/v1/enviar-emails', 'emails_url_funcao');
select vault.create_secret('<o mesmo EMAIL_CRON_SEGREDO>', 'emails_segredo');
```

Ao mudar o código do script: **Implantar** > **Gerenciar implantações** > editar > **Nova versão** (a URL não muda).
