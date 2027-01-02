# Requisitos

## 1. Contexto
A Federação Paraíba reúne UMPs locais de João Pessoa, Santa Rita, Mamanguape,
Cruz do Espírito Santo e Cabedelo. Conhecidas até aqui: UMP Mandacaru (João Pessoa),
UMP Cabedelo (Cabedelo) e UMP Memorial (João Pessoa, **desativada**). As demais são
cadastradas pelo administrador.

## 2. Perfis de acesso
| Papel | Escopo | Pode |
|---|---|---|
| `admin_federacao` | Federação | Presidente ou delegado. Aprovar usuários, atribuir papéis, criar/editar/desativar UMPs, documentos, diretoria, programações da federação |
| `tesoureiro_federacao` | Federação | Definir per capita anual, registrar recebimento dos repasses |
| `mesa_federacao` | Federação | Consultar painéis consolidados e envios |
| `presidente_ump` | Uma UMP | Ver tudo da sua UMP, enviar documentos à federação |
| `vice_presidente_ump` | Uma UMP | O mesmo que `presidente_ump` |
| `secretario_ump` | Uma UMP | Sócios, programações, envios |
| `segundo_secretario_ump` | Uma UMP | O mesmo que `secretario_ump` |
| `tesoureiro_ump` | Uma UMP | Tesouraria e contribuições |
| `socio` | Uma UMP | Programações, documentos, diretoria e a própria situação de contribuição |

- Uma pessoa pode acumular papéis. Cada vínculo tem início e fim (troca anual de diretoria).
- Quem entra com Google e ainda não foi alocado fica **pendente** e não vê nada além de uma tela de espera.
- O primeiro `admin_federacao` é criado por script de seed, a partir de um e-mail em variável de ambiente.

## 3. Módulos

### 3.1 Autenticação e alocação
- Login somente com Google.
- Tela do administrador: lista de pendentes, com ação de atribuir UMP e papel, ou recusar.
- Aceite de termo de privacidade no primeiro acesso.

### 3.2 UMPs
- Cadastro: nome, igreja, cidade, data de organização, status (ativa/desativada), logo, redes sociais.
- UMP desativada fica somente para leitura; o histórico é preservado.

### 3.3 Sócios
- Campos: nome, data de nascimento (a idade é calculada), categoria (`ativo` ou `cooperador`, conforme o GTSI), situação (arrolado/desligado), data de admissão, telefone e e-mail opcionais.
- Faixa etária de referência configurável (padrão 19 a 35, GTSI). Fora da faixa gera **aviso**, sem bloquear.
- Lista de aniversariantes do mês.
- Importação por CSV.
- Gestão pelo secretário.

### 3.4 Programações
- Título, descrição, data/hora, local, imagem, responsável, visibilidade (pública ou só da UMP).
- Calendário e lista; programações da federação aparecem para todas as UMPs.

### 3.5 Tesouraria da UMP (módulo crítico)
- Lançamentos de **entrada** e **saída**: data, categoria, descrição, valor, forma de pagamento, sócio (opcional), comprovante.
- **Numeração do comprovante:** o arquivo é renomeado para o código do lançamento (`601`, `602`, ...).
  - Padrão confirmado em 14/12/2026: último dígito do ano + sequência com 2 dígitos ou mais (2026: `601`, `602`, ..., `699`, `6100`).
  - Sequência única por UMP e por ano, compartilhada entre entradas e saídas, reiniciando em 01.
  - Número atribuído pelo banco, de forma atômica, na gravação (ordem de registro, não a data do fato).
  - Um lançamento com vários anexos usa `601`, `601-2`, `601-3`.
- Anexos: PDF, JPG/JPEG ou PNG, até 5 MB. Imagens são comprimidas no navegador antes do envio.
- Saldo inicial do ano, saldo corrente, resumo mensal e por categoria.
- Relatório anual e mensal em PDF (livro caixa) e exportação CSV.
- Estorno em vez de exclusão. Fechamento do ano bloqueia novos lançamentos nele.

### 3.6 Contribuições dos sócios
- Cada UMP escolhe **mensalidade** ou **anuidade** e informa o valor. Mudanças valem dali em diante.
- O sistema gera as cobranças por sócio arrolado, **ativos e cooperadores** (decidido em 19/12/2026); desligados ficam de fora.
  Cada UMP pode desligar a cobrança de cooperadores na configuração.
- Dar baixa em uma cobrança cria o lançamento de entrada correspondente (sem digitar duas vezes).
- Situação por sócio: em dia, pendente, isento.

### 3.7 Per capita (repasse à federação)
- O `tesoureiro_federacao` define, por ano: valor por sócio ativo, data de corte e prazo. Vale para todas as UMPs.
- Na data de corte, o sistema congela a quantidade de sócios ativos e calcula o valor devido (quantidade x valor). **[CONFIRMAR]**
- O tesoureiro da UMP registra o repasse (saída, com comprovante). O da federação confirma o recebimento.
- O repasse é devido independentemente de o sócio ter pago a contribuição local.

### 3.8 Documentos
- Biblioteca com PDFs, apresentações e links (vídeos, slides, Drive), por categoria.
- Aba do **GTSI**, com o arquivo oficial mais recente enviado pelo administrador e a data da versão.

### 3.9 Envios à federação
- A diretoria da UMP envia um arquivo (relatório anual, folha de estatística, ofício).
- Status: enviado, recebido, devolvido (com observação). Dispara e-mail.

### 3.10 Diretoria e páginas públicas
- Páginas sem login: início, sobre a federação, diretoria atual, mapa, próximas programações públicas.
- Diretorias (federação e UMPs): cargo, nome, foto opcional, gestão. Publicar nome e foto exige consentimento.
- Organização inspirada no site da UMP Nacional (menu: A Federação, UMPs, Eventos, Downloads, Contato), sem copiar textos ou imagens dele. As secretarias aparecem em A Federação, só quando houver.
- **Mapa da Paraíba** em SVG, com marcadores nas cidades das UMPs (base em `public/marca/mapa-paraiba.svg`). Tocar na cidade lista as UMPs. Versão em lista para acessibilidade.

### 3.11 E-mails automáticos
| Gatilho | Destinatário |
|---|---|
| Novo usuário pendente | Administradores |
| Usuário alocado ou recusado | O próprio usuário |
| Documento enviado à federação | Administradores e mesa |
| Envio recebido ou devolvido | Quem enviou |
| Per capita perto do prazo (15 e 3 dias) | Tesoureiro, presidente e vice-presidente da UMP |
| Repasse registrado / confirmado | Tesoureiro da federação / da UMP |

E-mails não levam dados de sócios nem anexos, apenas o aviso e o link.

## 4. Requisitos não funcionais
- Celular primeiro; instalável como PWA.
- Contraste e navegação por teclado adequados (WCAG AA).
- Exportação completa dos dados de uma UMP.
- Backup semanal automatizado e teste de restauração.

## 5. Fora do escopo da primeira versão
Pagamento on-line, Pix automático, aplicativo em loja, chat, tesouraria própria da federação.

## 6. Critérios de aceite principais
- Tesoureiro da UMP A não consegue ler dados da UMP B, nem chamando a API diretamente.
- Dois lançamentos simultâneos nunca recebem o mesmo número.
- O comprovante do lançamento 601 é baixado com o nome `601.pdf` ou `601.jpg`.
- Saldo do relatório = saldo inicial + entradas - saídas, incluindo estornos.
- Usuário pendente não acessa nenhum dado interno.
