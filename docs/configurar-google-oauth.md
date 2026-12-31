# Configurar o login com Google (gratuito)

Faça com a **conta institucional da federação**, não com uma conta pessoal (troca anual de diretoria).

## 1. Criar o cliente OAuth no Google Cloud
1. Acesse https://console.cloud.google.com/ e crie um projeto (ex.: "Federação Paraíba App").
2. Em **Google Auth Platform → Branding**, preencha o nome do app, o e-mail de suporte (institucional) e a logo.
3. Em **Audience**, escolha **External**. Enquanto estiver em teste, adicione os e-mails de quem vai testar.
4. Em **Data Access**, mantenha só os escopos básicos: `openid`, `.../auth/userinfo.email`, `.../auth/userinfo.profile`.
5. Em **Clients → Create client**, tipo **Web application**:
   - **Authorized JavaScript origins:** `http://localhost:5173` (local) e, depois, o endereço de produção.
   - **Authorized redirect URIs:**
     - local: `http://127.0.0.1:54321/auth/v1/callback`
     - produção: `https://<ref-do-projeto>.supabase.co/auth/v1/callback`
     - produção, login no endereço do app (seção 5): `https://federacao-paraiba.vercel.app/entrar/google`
6. Copie o **Client ID** e o **Client secret**. Não envie o secret por chat nem e-mail.

## 2. Ambiente local
1. Crie `supabase/.env` (ignorado pelo git) com:
   ```
   SUPABASE_AUTH_EXTERNAL_GOOGLE_CLIENT_ID=...
   SUPABASE_AUTH_EXTERNAL_GOOGLE_SECRET=...
   ```
2. Em `supabase/config.jsonc`, em `auth.external.google`, troque `"enabled": false` por `true`.
3. Reinicie: `npx supabase stop` e `npx supabase start`.
4. Abra `http://localhost:5173/entrar` e clique em **Entrar com Google**.

## 3. Produção (Fase 10)
1. No painel do Supabase: **Authentication → Sign In / Providers → Google**: ative e cole Client ID e secret.
2. **Desative o provedor Email** (o login de produção é só com Google).
3. Em **Authentication → URL Configuration**, defina o Site URL e as Redirect URLs do domínio de produção.
4. No Google Cloud, publique o app (**Audience → Publish app**).

## 4. Primeiro administrador
1. A pessoa entra no app uma vez com o Google (fica pendente).
2. Com `ADMIN_INICIAL_EMAIL` e `SUPABASE_SECRET_KEY` definidos no ambiente de quem executa, rode `npm run admin:inicial`.
3. A chave secreta nunca vai para o frontend nem para o git.

## 5. Mostrar o endereço do app na tela do Google
Sem isto, o Google mostra "Prosseguir para `<código>.supabase.co`". Um domínio próprio no Supabase é pago; esta
alternativa é gratuita: o Google devolve a pessoa a `/entrar/google`, no próprio app (`src/features/auth/google.ts`).

**Nesta ordem** (com a variável preenchida antes do passo 1, o login para de funcionar):
1. Google Cloud → **Clients** → o cliente de produção → **Authorized redirect URIs**: adicionar
   `https://federacao-paraiba.vercel.app/entrar/google`. **Manter** o endereço do Supabase que já está lá.
2. Supabase → **Authentication → Sign In / Providers → Google**: conferir que **Skip nonce checks** está desligado.
3. Vercel → projeto `federacao-paraiba` → **Settings → Environment Variables**: criar `VITE_GOOGLE_CLIENT_ID` com o
   Client ID (é público; o *secret* nunca vai aqui), só em **Production**, e publicar de novo.
4. Entrar em uma janela anônima e conferir a tela do Google.

Para desfazer: apagar a variável e publicar de novo; volta o fluxo anterior.
Se o endereço do site mudar, cadastrar o novo no passo 1 antes da troca.
