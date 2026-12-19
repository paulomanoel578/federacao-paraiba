# Editar e adicionar papéis: plano

**Spec:** `docs/superpowers/specs/2026-12-19-editar-papeis-design.md`

**Atenção na revisão:** salvar sem mudar nada; manter a UMP quando ela foi desativada; papel de federação para
papel de UMP (e o inverso); limpar o fim; pessoa ativa sem nenhum vínculo vigente.

- [x] 1. Banco: `supabase/tests/editar_vinculo_test.sql` (falhando) e depois a migration
  `20261219182632_editar_vinculo.sql` com
  `editar_vinculo(p_vinculo uuid, p_papel papel, p_inicio date, p_ump uuid default null, p_fim date default null) returns void`.
- [x] 2. Tela: `paraRpcEdicao(vinculoId, dados)` em `esquemaAlocacao.ts` com teste; formulário reutilizado em
  `PainelUsuarios.tsx` para atribuir, editar e adicionar; e2e em `e2e/alocacao.spec.ts`.
- [x] 3. Guia do administrador, roteiro de troca de diretoria, arquitetura e verificação completa.
