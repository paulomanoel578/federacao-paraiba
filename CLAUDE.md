# CLAUDE.md: App da Federação Paraíba de Mocidades (UMP)

## O que é
Aplicativo web (PWA, pensado primeiro para celular) de gestão da federação de UMPs
(Uniões de Mocidade Presbiteriana, IPB) na Paraíba. Cada UMP local tem seu ambiente
para sócios, programações e tesouraria. A mesa executiva da federação administra o todo.

Leia antes de qualquer tarefa:
- `docs/requisitos.md`: o que construir e as regras de negócio
- `docs/arquitetura.md`: como construir (dados, segurança, pastas)
- `docs/identidade-visual.md`: cores, fontes, componentes e logo
- `docs/plano.md`: ordem de execução; marque as caixas ao concluir

## Stack (não trocar sem perguntar)
- React + Vite + TypeScript (strict), Tailwind CSS, React Router, TanStack Query
- Formulários: React Hook Form + Zod
- Backend: Supabase (Postgres, Auth com Google, Storage, Edge Functions)
- Hospedagem: Vercel (site estático, plano Hobby, conta pessoal do Paulo; decidido em 19/12/2026)
- Testes: Vitest (unidade), pgTAP via `supabase test db` (RLS), Playwright (fluxos)

## Regras inegociáveis
1. **Custo zero.** Não adicionar serviço, API ou biblioteca paga. Se algo exigir pagamento, parar e perguntar.
2. **Segurança no banco.** Toda tabela nasce com RLS habilitado e políticas. Esconder botão não é controle de acesso.
3. **Isolamento entre UMPs.** Um usuário de uma UMP nunca lê nem grava dados de outra.
4. **Dados sensíveis.** Vínculo religioso é dado pessoal sensível (LGPD, art. 5º, II). Coletar o mínimo, nunca CPF ou RG, nunca dados reais em testes, seeds ou logs.
5. **Segredos** só em `.env.local` e nos secrets da plataforma. A chave `service_role` nunca vai para o frontend.
6. **Dinheiro** em centavos (inteiro). Nunca float.
7. **Lançamento financeiro não se apaga.** Correção é por estorno, e o número não é reutilizado.
8. **Banco só muda por migration** em `supabase/migrations/`.
9. **GTSI:** o app exibe o arquivo oficial enviado pelo administrador. Não transcrever o conteúdo no código.
10. **Marca:** seguir `docs/identidade-visual.md` e usar a logo de `public/marca/`. Não redesenhar o emblema da UMP.

## Convenções
- Interface, domínio e nomes de tabelas em português (sem acento nos identificadores); código auxiliar em inglês.
- Datas em `dd/mm/aaaa`, fuso `America/Fortaleza`, moeda BRL.
- Componentes por funcionalidade em `src/features/<nome>/`.
- Commits pequenos, no padrão Conventional Commits.

## Como trabalhar
- Uma fase do plano por vez. No início da fase, apresente o plano e aguarde aprovação.
- Uma fase só termina com `npm run lint`, `npm run typecheck`, `npm test` e `supabase test db` passando e com o roteiro de validação da fase executado.
- Regra de negócio ambígua: pergunte. Itens marcados **[CONFIRMAR]** não devem ser decididos sozinho; use o padrão indicado e deixe configurável.

## Comandos
```
npm run dev | build | lint | typecheck | test
supabase start | db reset | test db
```
(Criar esses scripts na Fase 0.)
