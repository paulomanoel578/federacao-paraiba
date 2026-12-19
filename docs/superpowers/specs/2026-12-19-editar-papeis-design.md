# Editar e adicionar papéis (aprovado em 19/12/2026)

**Intenção:** o administrador corrige ou troca um papel sem encerrar o vínculo e criar outro.

**O que muda**
- "Editar" em cada vínculo vigente: formulário preenchido (papel, UMP, início, fim), Salvar e Cancelar.
- "Adicionar papel" para quem já está ativo, inclusive quem ficou sem nenhum vínculo vigente.
- RPC `editar_vinculo`, por migration. Atualiza a própria linha; a auditoria guarda antes e depois.

**Travas:** só `admin_federacao`; ninguém altera o próprio papel; sem papel repetido no mesmo período;
vínculo encerrado não se edita; UMP desativada não pode ser escolhida (manter a UMP atual é permitido).

**Fora do escopo:** troca anual de diretoria continua sendo encerrar e atribuir, para preservar o histórico;
reativar perfil bloqueado.

**Abordagens:** (1) atualizar a linha, com auditoria: escolhida; (2) encerrar e recriar por trás:
enche o histórico de vínculos falsos a cada correção.
