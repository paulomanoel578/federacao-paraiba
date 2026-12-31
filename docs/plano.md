# Plano de execução

Uma fase por vez. Cada uma termina com testes passando e a validação feita.

## Fase 0: Fundação
- [x] Projeto Vite + React + TS, Tailwind, lint (oxlint), typecheck, Vitest
- [x] `supabase init`, `.env.example`, scripts do `package.json`, `.gitignore`
- [x] Layout base responsivo com tokens de `docs/identidade-visual.md` e logo de `public/marca/`
- **Validar:** `npm run dev` abre (conferido em 390 px e 1280 px em 14/12/2026); CI roda no primeiro push (verde em 15/12/2026)

## Fase 1: Login, papéis e segurança
- [x] `perfis`, `umps`, `vinculos`, funções de papel, RLS e auditoria
- [x] Login com Google (testado com conta real em 15/12/2026), tela de pendente, termo de privacidade (rascunho)
- [x] Painel de alocação do administrador e seed do primeiro admin (`npm run admin:inicial`)
- **Validar:** com 3 contas de teste, o pendente não vê nada e o admin aloca; pgTAP de isolamento
  (14/12/2026: 40 testes pgTAP, `npm run verificar:isolamento` 14/14 pela API, fluxo Playwright ok; CI pendente de repositório)

## Fase 2: UMPs, diretoria e mapa
- [x] CRUD de UMPs (com desativação), diretorias, mapa da Paraíba
- **Validar:** UMP Memorial aparece como desativada; marcadores nas cidades certas
  - Validado em 14/12/2026: 67 testes pgTAP, 52 Vitest, 4 e2e (mapa, UMP com logo e desativação,
    diretoria com consentimento); os 223 centróides caem dentro do próprio município (checado em `tools/gerar_centroides.py`).

## Fase 3: Sócios
- [x] Cadastro, categorias, aviso de faixa etária, aniversariantes, importação CSV
- **Validar:** secretário da UMP A não vê sócio da UMP B
  - Validado em 14/12/2026: 99 testes pgTAP (32 da Fase 3), 65 Vitest, 7 e2e e a checagem pela API
    (`npm run verificar:isolamento`), que inclui sócios.

## Fase 4: Tesouraria
- [x] Exercícios, categorias, `registrar_lancamento`, estorno, fechamento (reabertura só pelo admin)
- [x] Upload com compressão e renomeação; download assinado
- [x] Saldo, resumos, PDF e CSV
- **Validar:** critérios de aceite de `requisitos.md`, incluindo 20 lançamentos simultâneos
  - Validado em 15/12/2026: 153 testes pgTAP (54 da Fase 4), 77 Vitest, 9 e2e, `npm run verificar:isolamento`
    (inclui tesouraria e Storage) e `npm run verificar:concorrencia` (20 simultâneos, números distintos e consecutivos);
    tela conferida em 390 px e 1280 px.

## Fase 5: Contribuições e per capita
- [x] Mensalidade/anuidade, cobranças, baixa gerando entrada
- [x] Per capita da federação, data de corte, repasse e confirmação
- **Validar:** conferir os valores de uma UMP fictícia contra uma planilha
  - Validado em 19/12/2026: 228 testes pgTAP (75 da Fase 5), 93 Vitest (com as planilhas fictícias de contribuições
    e per capita em `contribuicoes.test.ts` e `percapita.test.ts`), 12 e2e e `npm run verificar:isolamento`
    (inclui cobranças, configuração e repasses); telas conferidas em 390 px e 1280 px.
  - Ligação do cadastro de sócio à conta: feita pelo secretário na tela de sócios (Fase 6), porque a federação não lê nomes de sócios.

## Fase 6: Programações
- [x] CRUD com imagem, calendário, visibilidade
- **Validar:** programação interna não aparece sem login
  - Validado em 19/12/2026: 270 testes pgTAP (42 da Fase 6), 103 Vitest, 13 e2e e `npm run verificar:isolamento`
    (anônimo, pendente e outra UMP não leem a interna nem assinam a imagem dela); telas em 390 px e 1280 px.
  - Decidido em 19/12/2026: secretário e presidente editam as programações da UMP; admin e mesa, as da federação.
    Cancelar mantém na agenda; apagar só no mesmo dia do cadastro.

## Fase 7: Documentos, GTSI e envios
- [x] Biblioteca, aba do GTSI, envios com status
- **Validar:** UMP não vê envio de outra UMP
  - Validado em 19/12/2026: 314 testes pgTAP (44 da Fase 7), 117 Vitest, 15 e2e e `npm run verificar:isolamento`
    (outra UMP, sócio e anônimo não leem envios nem assinam os arquivos; anônimo só alcança documentos públicos);
    telas em 390 px e 1280 px.
  - Padrões adotados (ajustáveis): admin e mesa marcam recebido ou devolvido; envio não se altera nem se apaga,
    devolvido se envia de novo, ligado ao anterior. Só o admin publica na biblioteca. O PDF do GTSI é enviado
    pelo admin no próprio app (pendente com o Paulo).

## Fase 8: E-mails
- [x] `email_outbox`, gatilhos, Edge Function, adaptador do Apps Script, reenvio em falha
- [x] Lembretes agendados do per capita
- **Validar:** cada gatilho da tabela envia uma única vez
  - Validado em 19/12/2026: 343 testes pgTAP (29 da Fase 8: cada gatilho, chave única, lembretes de 15 e 3 dias,
    cota e novas tentativas), 132 Vitest, 16 e2e e `npm run verificar:isolamento`. Ponta a ponta local:
    pg_cron -> Vault -> pg_net -> Edge Function (provedor de teste) enviou 7 avisos; a segunda chamada enviou 0.
  - Pendente (Fase 10, com o Paulo): criar o Apps Script na conta institucional (`scripts/apps-script/LEIA-ME.md`),
    secrets da função e os dois segredos no Vault.

## Fase 9: Páginas públicas e PWA
- [x] Início, sobre, diretoria, mapa, agenda; instalação no celular; acessibilidade
- **Validar:** Lighthouse e teste em um celular real
  - Validado em 19/12/2026 (build de produção, Lighthouse 12 em modo celular): Acessibilidade 100, Boas práticas 100 e
    SEO 100 em início, UMPs, A Federação e Eventos; Desempenho 84–88. `/entrar` fica com SEO 66 de propósito
    (`robots.txt` não deixa indexar a tela de login). axe (WCAG 2.1 AA) sem violações em 10 páginas públicas e
    10 telas internas; 352 pgTAP, 137 Vitest, 29 e2e.
  - Decidido em 19/12/2026: Secretarias = membros da diretoria da federação com cargo "Secretário(a) de/da/do …"
    (os 1º/2º secretários e o executivo ficam na diretoria); texto "Sobre", e-mail e Instagram editáveis pelo admin.
  - Alterado em 31/12/2026: sem item próprio no menu; as secretarias aparecem em A Federação, só quando houver.
  - Pendente (Fase 10): teste em um celular real, com o app publicado.

## Fase 10: Publicação
- [ ] Projeto Supabase de produção e Vercel (conta pessoal do Paulo; rewrite de SPA em `vercel.json`), OAuth do Google em produção
- [x] Keep-alive (GitHub Actions), backup semanal criptografado e **um teste de restauração**
  - 19/12/2026: workflow `Manutenção` (keep-alive diário; backup aos domingos, AES-256, últimas 8 semanas num
    repositório privado `federacao-paraiba-backups`). Fica inativo até os secrets serem configurados.
  - Restauração testada em 19/12/2026 no Supabase local, num banco vazio (sem migrations): 42 tabelas e 124 linhas
    iguais; permissões, políticas, RLS e agendamentos idênticos aos das migrations (1.570 itens); arquivos do
    Storage de volta; `verificar:isolamento` ok. Achados corrigidos no caminho: o dump não traz as políticas do
    Storage (nova função `ddl_politicas_storage`, só service_role) nem o pg_cron (`pos-restauracao.sql`), e sem
    `pre-restauracao.sql` as permissões padrão do Supabase abririam funções e tabelas. Ver `scripts/backup/LEIA-ME.md`.
  - `vercel.json`: rewrite de SPA e cabeçalhos de segurança; CSP conferida no build de produção (sem bloqueios,
    imagens assinadas ok).
- [x] Guia de uma página por perfil; roteiro de troca anual de diretoria (`docs/guias/`)
- [ ] Piloto com uma UMP por um mês antes de liberar para todas

## Revisão de segurança e do site público (31/12/2026)
- [x] Migration `endurecimento_seguranca`, CSP mais restrita, PKCE, ações do CI fixadas por hash, Dependabot
- [x] Site público redesenhado; login no endereço do app
- [x] Aplicar a migration em produção, publicar o site e a Edge Function `enviar-emails`

## Pendências com o responsável (Paulo)
- [x] Login no endereço do app (31/12/2026): em produção, testado com conta real; ver seção 5 de `docs/configurar-google-oauth.md`
- [x] Significado do código `601` (ver requisitos 3.5): confirmado o padrão
- [x] O que a federação pode ver das UMPs: somente totais
- [ ] Data de corte e regra do per capita, com o tesoureiro da federação
- [x] Cores extraídas do ump.org.br e logo da federação aplicada
- [ ] Logo original em alta resolução ou vetor (recebida só a `logo-horizontal.png`; `logo.png` e `icone-app.png` foram recortados dela, provisoriamente. Com o original, rodar `tools/recortar_logo.py`)
- [x] Repositório no GitHub para o CI (15/12/2026: privado na conta pessoal do Paulo, `paulomanoel578/federacao-paraiba`)
- [x] Cliente OAuth do Google na conta institucional (15/12/2026: cliente de desenvolvimento local; o de produção fica para a Fase 10)
- [ ] Revisão do termo de privacidade pela diretoria (`src/features/auth/termo/termo-v1.md`)
- [ ] PDF atual do GTSI
- [x] E-mail institucional: federacaoparaibaump@gmail.com (Google Cloud/OAuth e envio de e-mail ficam nele; Vercel, Supabase e GitHub ficam na conta pessoal do Paulo, decidido em 19/12/2026)
- [x] Recuperar a senha desse e-mail, trocá-la e conferir telefone/e-mail de recuperação (15/12/2026; verificação em duas etapas ativa)
- [ ] Lista de UMPs reais (nome, igreja, cidade), cadastrada pelo app
