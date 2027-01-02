# Arquitetura

## 1. Visão geral
```
Navegador (PWA React)  <- hospedado na Vercel
   |
   v
Supabase: Auth (Google) | Postgres + RLS | Storage privado | Edge Functions
                                  |
                          email_outbox -> Edge Function -> provedor de e-mail
Agendados: keep-alive diário e backup semanal (GitHub Actions) | rotina de e-mails
```

## 2. Serviços gratuitos e limites (conferidos em 14/12/2026; reconferir antes de publicar)
| Item | Escolha | Atenção |
|---|---|---|
| Banco, login, arquivos | Supabase Free | 500 MB de banco, 1 GB de arquivos, pausa após 1 semana sem uso, sem backup automático, máximo de 2 projetos ativos |
| Hospedagem | Vercel Hobby | Plano para uso pessoal ou **não comercial**: o app é sem fins lucrativos e sem cobrança on-line. Rewrite de SPA em `vercel.json` (decidido em 19/12/2026, no lugar da Cloudflare) |
| E-mail (início) | Google Apps Script em uma conta Gmail da federação | Não exige domínio; cota diária baixa (cerca de 100 destinatários em conta comum; conferir) |
| E-mail (depois) | Resend Free | Até 100 por dia; para enviar a terceiros é preciso domínio próprio verificado (domínio é pago) |

Mitigações obrigatórias:
- **Pausa:** workflow agendado do GitHub Actions faz uma consulta simples diariamente (grátis, junto do backup).
- **Backup:** workflow semanal com `supabase db dump` e cópia do Storage, **criptografados**, em repositório privado ou Drive da federação.
- **Espaço:** compressão de imagem (lado maior de 1600 px) e painel de uso do Storage.
- O e-mail fica atrás de uma interface `enviarEmail()`, para trocar de provedor sem mexer nas regras.

Contas (decidido por Paulo em 19/12/2026): **Vercel, Supabase e GitHub** ficam na conta pessoal do Paulo, com possibilidade de transferência
se a diretoria mudar. **Google Cloud (OAuth) e o Gmail de envio** ficam no e-mail institucional da federação.

## 3. Modelo de dados
Valores em centavos. Todas as tabelas têm `id uuid`, `criado_em`, `criado_por`.

| Tabela | Campos principais |
|---|---|
| `perfis` | id = auth.users.id, nome, email, status (pendente/ativo/bloqueado), termo_aceito_em |
| `umps` | nome, igreja, cidade, codigo_ibge, data_organizacao, status, logo_path |
| `vinculos` | perfil_id, ump_id (nulo = federação), papel, inicio, fim |
| `socios` | ump_id, perfil_id?, nome, data_nascimento, categoria, situacao, admitido_em, desligado_em, telefone?, email? |
| `programacoes` | ump_id (nulo = federação), titulo, descricao, inicio, fim, local, imagem_path, visibilidade |
| `config_contribuicao` | ump_id, modalidade (mensal/anual), valor_centavos, vigente_desde |
| `cobrancas` | ump_id, socio_id, competencia, valor_centavos, status. Única por (socio_id, competencia) |
| `exercicios` | ump_id, ano, saldo_inicial_centavos, ultimo_numero, fechado_em |
| `lancamentos` | ump_id, ano, numero, codigo, tipo, categoria_id, descricao, valor_centavos (> 0), data, forma_pagamento, socio_id?, cobranca_id?, estorno_de? |
| `categorias` | ump_id (nulo = padrão), nome, tipo |
| `comprovantes` | lancamento_id, ordem, path, mime, tamanho_bytes |
| `per_capita` | ano, valor_centavos, data_corte, prazo |
| `repasses` | ump_id, ano, qtd_ativos, valor_devido_centavos, status, lancamento_id? |
| `documentos` | titulo, categoria, tipo (arquivo/link), path ou url, versao, publico |
| `envios` | ump_id, titulo, path, status, observacao |
| `diretorias` | ump_id (nulo = federação), nome, cargo, foto_path?, gestao_inicio, gestao_fim, publicar |
| `email_outbox` | destinatario, modelo, dados, status, tentativas, enviado_em |
| `auditoria` | perfil_id, acao, tabela, registro_id, antes, depois |

Restrições: `unique (ump_id, ano, numero)` em `lancamentos`.

### Numeração atômica
Função `registrar_lancamento(...)` (`security definer`, validando o papel dentro dela):
1. `update exercicios set ultimo_numero = ultimo_numero + 1 where ump_id = ? and ano = ? and fechado_em is null returning ultimo_numero`
2. `codigo = (ano % 10)::text || lpad(numero::text, greatest(2, length(numero::text)), '0')`
3. Insere o lançamento na mesma transação.

Sem `insert`, `update` ou `delete` diretos em `lancamentos` para os clientes.

### Arquivos
Buckets **privados**: `comprovantes/{ump_id}/{ano}/{codigo}.{ext}`, `envios/{ump_id}/...`, `documentos/...`.
Bucket público somente para imagens de programações públicas, logos e fotos com consentimento.
Download por URL assinada de curta duração, com o nome do código.
Se o envio do anexo falhar, o lançamento fica marcado como "sem comprovante" e permite anexar depois.

## 4. Segurança
- Funções SQL `privado.tem_papel(ump_id, papeis[])` e `privado.eh_federacao(papeis[])`, usadas nas políticas.
  Ficam no schema `privado`, que não é exposto pela API (funções `security definer` em `public` viram endpoints).
- Vice-presidente e 2º secretário da UMP (02/01/2027) têm as mesmas permissões do presidente e do secretário:
  `privado.papel_base` (no frontend, `papelBase`) converte o papel antes da comparação. As políticas citam só o titular.
- Vínculo vale quando: perfil `ativo`, `inicio <= hoje`, `fim` nulo ou `>= hoje` (inclusivo, fuso de Fortaleza)
  e `encerrado_em` nulo (revogação imediata pelo admin).
- Cada tabela recebe `GRANT` explícito: tabelas novas não ficam expostas sozinhas na Data API.
- Clientes não gravam em `perfis` nem `vinculos`: só as RPCs `aceitar_termo`, `alocar_usuario`,
  `recusar_usuario`, `editar_vinculo` e `encerrar_vinculo` (validam o papel por dentro). Editar altera a própria linha e
  a auditoria guarda o antes e o depois. `definir_admin_inicial` só pela `service_role`.
- Frontend usa a chave **publicável**; a chave secreta só existe em scripts locais e no servidor.
- Login (31/12/2026): com `VITE_GOOGLE_CLIENT_ID`, o app pede ao Google só o `id_token` e o troca por sessão com
  `signInWithIdToken`, com `state` e `nonce` de uso único; sem a variável, OAuth do Supabase com PKCE.
- CSP em `vercel.json`: `connect-src` e `img-src` citam o projeto Supabase de produção. Trocou de projeto, trocar ali.
- O visitante sem login lê só as colunas usadas no site (grant por coluna para `anon`): coluna nova que precise ser
  pública exige grant. Diretoria publicada só aparece durante a gestão.
- Ordem das telas internas: login → recusado → termo de privacidade → espera (pendente) → painel.
- Federação enxerga **totais** das UMPs (sócios ativos, per capita, envios) por views ou funções agregadas. **Não** lê nomes de sócios nem lançamentos (confirmado em 14/12/2026).
- Somente `admin_federacao` cria e edita vínculos, inclusive os próprios (decidido em 19/12/2026; fica na auditoria).
  Ninguém cria, edita ou encerra o **próprio papel de administrador**. Consequência aceita: um admin pode se dar um
  cargo de UMP e passar a ver os dados dela.
- Sócios (Fase 3): o secretário gerencia; presidente e tesoureiro da UMP só leem; o sócio lê o próprio cadastro.
  O cliente não grava `perfil_id` (grant por coluna). Sócio não muda de UMP. Não se apaga sócio: sai por
  desligamento; exclusão só corrige cadastro feito por engano no mesmo dia. Duplicidade (nome + nascimento) é recusada.
- A auditoria de `socios` guarda dados pessoais: só o presidente e o secretário da UMP leem; a federação não.
- Importação de sócios por CSV: lida e validada no navegador; gravada num único insert (tudo ou nada).
  A exportação neutraliza fórmulas (injeção de CSV).
- `configuracoes` (linha única, só o admin altera): faixa etária de referência, padrão 19 a 35.
- Políticas de Storage seguem as mesmas regras das tabelas (primeiro segmento do caminho = `ump_id`).
- Auditoria por trigger em `vinculos`, `socios`, `lancamentos`, `per_capita` e `repasses`.
- Validar tipo real e tamanho dos arquivos no servidor.
- Tesouraria (Fase 4, decidido em 15/12/2026): o tesoureiro da UMP lança, estorna e fecha o ano; o presidente só lê;
  a federação vê só status e saldo por UMP (`totais_tesouraria`). Reabrir ano fechado: só `admin_federacao`, com motivo.
  Lançamentos e comprovantes são imutáveis (trigger), sem grant de escrita; tudo passa pelas RPCs.
  Estorno: tipo oposto, mesma categoria e valor, número novo, no mesmo exercício; não se estorna duas vezes nem estorno.
  Comprovante: o cliente envia ao Storage (política confere papel, código existente e caminho) e chama
  `registrar_comprovante`, que lê tipo e tamanho do próprio Storage. Imagens viram JPEG (1600 px) no navegador.
  Livro caixa em PDF gerado no navegador com `pdf-lib` (MIT).
- Contribuições e per capita (Fase 5, decidido em 19/12/2026): o tesoureiro da UMP define a contribuição
  (`config_contribuicao`, uma linha por vigência; não muda competência já cobrada), gera cobranças por competência
  (idempotente; arrolados, cooperadores conforme a UMP), dá baixa (cria a entrada "Contribuições dos sócios" pela mesma
  numeração atômica) e isenta com motivo. Estornar a baixa reabre a cobrança. O presidente só lê; o sócio lê as próprias
  cobranças se o admin ligou o cadastro à conta (`ligar_socio_conta`). A federação não lê cobranças.
  Per capita: o `tesoureiro_federacao` define valor, corte e prazo e congela a partir da data de corte (contagem por
  admissão/desligamento na data; categoria do cadastro no momento; cooperadores só se `conta_cooperadores`, **[CONFIRMAR]**).
  O tesoureiro da UMP registra o repasse (saída "Per capita à federação"); a federação confirma. Estorno de repasse
  registrado volta a pendente; de repasse confirmado é recusado. Cobranças, per capita e repasses não se apagam.
- Programações (Fase 6): pública = qualquer pessoa (anon); interna de UMP = vínculo com a UMP (sócio incluído);
  interna da federação = qualquer vínculo ativo. Editam secretário e presidente da UMP; admin e mesa na federação.
  Imagens no bucket **privado** `programacoes/{ump_id|federacao}/{id}.webp`; o link assinado só sai se a pessoa
  enxerga a programação que aponta para o arquivo (a política consulta `programacoes` com o RLS de quem pede).
- Ligação sócio ↔ conta: `ligar_socio_conta`, pelo secretário da UMP (ou admin); `contas_de_socio` lista para o
  secretário só as contas com vínculo de sócio na UMP.
- Documentos (Fase 7): bucket **privado** `documentos/{id}.{ext}`; só o admin publica. Públicos aparecem em
  Downloads sem login; os demais exigem vínculo ativo. O GTSI é um documento `gtsi` (PDF, com data da versão); a
  vigente é a de data mais recente. Tipo e tamanho são lidos do Storage pelo banco, não do navegador.
- Envios (Fase 7): bucket **privado** `envios/{ump_id}/{envio_id}.{ext}`, sem update nem delete (arquivo enviado não
  se troca). Enviam presidente e secretário da UMP ativa (`registrar_envio`); leem eles, o tesoureiro da UMP, o admin
  e a mesa. Admin e mesa respondem (`responder_envio`); devolução exige observação; reenvio aponta `reenvio_de`.
- E-mails (Fase 8): gatilhos `security definer` enfileiram em `email_outbox` com **chave única** (o mesmo aviso nunca
  entra duas vezes). Dados mínimos, sem sócios nem observações. O admin lê só a situação (sem `dados`); só a
  `service_role` reserva e conclui. `pg_cron` aciona a Edge Function `enviar-emails` a cada 5 min via `pg_net`, com URL e
  segredo no **Vault**; lembretes do per capita às 8h (Fortaleza). Provedor atrás de `EnviarEmail`
  (`supabase/functions/_shared/emails.ts`): Apps Script hoje, Resend depois. Erro: até 5 tentativas com espera
  crescente; cota diária: volta à fila às 8h do dia seguinte. Logs só com contagens.
- Site público (Fase 9): `config_site` (linha única) com texto "Sobre", e-mail e Instagram; todos leem, só o admin
  altera (auditado).
- PWA (Fase 9): `vite-plugin-pwa` guarda só a casca do app (código, estilos, fontes e marca). **Nenhuma resposta do
  Supabase é guardada no aparelho** (sem `runtimeCaching`): dados pessoais não ficam no celular. Atualização com aviso
  ("Nova versão disponível"); telas internas carregadas sob demanda.
- Testes pgTAP para cada política: quem pode e quem **não** pode.

## 5. Estrutura de pastas
```
/
├── CLAUDE.md
├── docs/
├── public/marca/          # logo e mapa
├── public/dados/          # malha dos municípios
├── tools/                 # scripts da logo e do mapa
├── src/
│   ├── app/               # rotas, layouts, guardas
│   ├── features/          # auth, umps, socios, programacoes, tesouraria,
│   │                      # contribuicoes, percapita, documentos, envios,
│   │                      # diretoria, mapa, publico
│   ├── components/        # interface compartilhada
│   └── lib/               # supabase, datas, moeda, pdf
├── supabase/
│   ├── migrations/
│   ├── functions/
│   ├── tests/
│   └── seed.sql           # dados fictícios
└── .github/workflows/     # testes e backup
```

## 6. Mapa
Malha municipal já versionada em `public/dados/municipios-pb.geojson`.
Renderizar em SVG, sem serviço de mapas pago nem chave de API. Decisão da Fase 2: em vez de `d3-geo` no navegador,
a base é `public/marca/mapa-paraiba.svg` e os marcadores usam centróides pré-calculados por `tools/gerar_centroides.py`
(mesma projeção de `gerar_mapa.py`), em `src/features/mapa/municipios-pb.json`. Menos JavaScript no celular.
