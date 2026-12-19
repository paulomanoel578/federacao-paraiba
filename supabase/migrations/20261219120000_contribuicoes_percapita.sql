-- Fase 5: contribuições dos sócios e per capita da federação.
-- Contribuições: cada UMP escolhe mensalidade ou anuidade; o tesoureiro gera as cobranças por competência
-- (sócios arrolados, ativos e cooperadores, decidido em 19/12/2026; cooperadores configuráveis por UMP).
-- A baixa cria a entrada no livro caixa (mesma numeração atômica da Fase 4). Estornar essa entrada reabre a cobrança.
-- Per capita: o tesoureiro da federação define valor, data de corte e prazo do ano; a partir da data de corte congela
-- a quantidade de sócios de cada UMP. O tesoureiro da UMP registra o repasse (saída) e a federação confirma.
-- A federação vê só os repasses (quantidade e valor por UMP), nunca cobranças nem nomes.

create type public.modalidade_contribuicao as enum ('mensal', 'anual');
create type public.status_cobranca as enum ('pendente', 'paga', 'isenta');
create type public.status_repasse as enum ('pendente', 'registrado', 'confirmado');

-- ---------------------------------------------------------------------------
-- Configuração da contribuição (histórico: cada mudança é uma linha nova)
-- ---------------------------------------------------------------------------
create table public.config_contribuicao (
  id uuid primary key default gen_random_uuid(),
  ump_id uuid not null references public.umps (id) on delete restrict,
  modalidade public.modalidade_contribuicao not null,
  valor_centavos bigint not null check (valor_centavos > 0),
  inclui_cooperadores boolean not null default true,
  vigente_desde date not null check (extract(day from vigente_desde) = 1),
  criado_em timestamptz not null default now(),
  criado_por uuid references public.perfis (id) on delete set null,
  unique (ump_id, vigente_desde)
);
comment on table public.config_contribuicao is 'Contribuição dos sócios por UMP. Vale a linha mais recente com vigente_desde <= competência.';

create trigger config_contribuicao_carimbo before insert or update on public.config_contribuicao
  for each row execute function privado.carimbar_criacao();
create trigger config_contribuicao_auditoria after insert or update on public.config_contribuicao
  for each row execute function privado.auditar();

alter table public.config_contribuicao enable row level security;
revoke all on public.config_contribuicao from anon, authenticated;
grant select on public.config_contribuicao to authenticated;
create policy config_contribuicao_ler on public.config_contribuicao for select to authenticated
  using (privado.tem_papel(ump_id, array['tesoureiro_ump', 'presidente_ump']::public.papel[]));

-- ---------------------------------------------------------------------------
-- Cobranças (uma por sócio e competência)
-- ---------------------------------------------------------------------------
create table public.cobrancas (
  id uuid primary key default gen_random_uuid(),
  ump_id uuid not null references public.umps (id) on delete restrict,
  socio_id uuid not null references public.socios (id) on delete restrict,
  competencia date not null check (extract(day from competencia) = 1),
  modalidade public.modalidade_contribuicao not null,
  valor_centavos bigint not null check (valor_centavos > 0),
  status public.status_cobranca not null default 'pendente',
  lancamento_id uuid unique references public.lancamentos (id) on delete restrict,
  isencao_motivo text check (char_length(isencao_motivo) <= 300),
  criado_em timestamptz not null default now(),
  criado_por uuid references public.perfis (id) on delete set null,
  unique (socio_id, competencia),
  constraint cobrancas_paga_tem_lancamento check ((status = 'paga') = (lancamento_id is not null)),
  constraint cobrancas_isenta_tem_motivo check ((status = 'isenta') = (isencao_motivo is not null))
);
create index cobrancas_ump_competencia_idx on public.cobrancas (ump_id, competencia);
comment on table public.cobrancas is 'Contribuição devida por sócio. Muda só pelas RPCs; não se apaga.';

create trigger cobrancas_carimbo before insert or update on public.cobrancas
  for each row execute function privado.carimbar_criacao();
create trigger cobrancas_auditoria after insert or update on public.cobrancas
  for each row execute function privado.auditar();

create function privado.nao_apagar()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  raise exception 'Registro financeiro não se apaga' using errcode = '55000';
end;
$$;
revoke all on function privado.nao_apagar() from public;
create trigger cobrancas_nao_apagar before delete on public.cobrancas
  for each row execute function privado.nao_apagar();

-- A baixa liga o lançamento à cobrança.
alter table public.lancamentos
  add constraint lancamentos_cobranca_fk foreign key (cobranca_id) references public.cobrancas (id) on delete restrict;

-- O próprio sócio (conta ligada ao cadastro) vê as suas cobranças.
create function privado.eh_proprio_socio(p_socio uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.socios where id = p_socio and perfil_id = (select auth.uid()))
$$;
revoke all on function privado.eh_proprio_socio(uuid) from public;
grant execute on function privado.eh_proprio_socio(uuid) to authenticated;

alter table public.cobrancas enable row level security;
revoke all on public.cobrancas from anon, authenticated;
grant select on public.cobrancas to authenticated;
create policy cobrancas_ler on public.cobrancas for select to authenticated
  using (
    privado.tem_papel(ump_id, array['tesoureiro_ump', 'presidente_ump']::public.papel[])
    or privado.eh_proprio_socio(socio_id)
  );

-- ---------------------------------------------------------------------------
-- Per capita (um por ano, vale para todas as UMPs)
-- ---------------------------------------------------------------------------
create table public.per_capita (
  id uuid primary key default gen_random_uuid(),
  ano smallint not null unique check (ano between 2000 and 2100),
  valor_centavos bigint not null check (valor_centavos > 0),
  data_corte date not null,
  prazo date not null,
  -- [CONFIRMAR] com o tesoureiro da federação. Padrão: só sócios da categoria "ativo".
  conta_cooperadores boolean not null default false,
  congelado_em timestamptz,
  congelado_por uuid references public.perfis (id) on delete set null,
  criado_em timestamptz not null default now(),
  criado_por uuid references public.perfis (id) on delete set null,
  constraint per_capita_prazo check (prazo >= data_corte)
);
comment on table public.per_capita is 'Per capita anual. Depois de congelado (data de corte), não muda.';

create trigger per_capita_carimbo before insert or update on public.per_capita
  for each row execute function privado.carimbar_criacao();
create trigger per_capita_auditoria after insert or update on public.per_capita
  for each row execute function privado.auditar();
create trigger per_capita_nao_apagar before delete on public.per_capita
  for each row execute function privado.nao_apagar();

-- Qualquer pessoa com vínculo válido (é regra geral, sem dado pessoal).
create function privado.tem_vinculo()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.vinculos v
    join public.perfis p on p.id = v.perfil_id
    where v.perfil_id = (select auth.uid())
      and p.status = 'ativo'
      and v.encerrado_em is null
      and v.inicio <= privado.hoje()
      and (v.fim is null or v.fim >= privado.hoje())
  )
$$;
revoke all on function privado.tem_vinculo() from public;
grant execute on function privado.tem_vinculo() to authenticated;

alter table public.per_capita enable row level security;
revoke all on public.per_capita from anon, authenticated;
grant select on public.per_capita to authenticated;
create policy per_capita_ler on public.per_capita for select to authenticated
  using ((select privado.tem_vinculo()));

-- ---------------------------------------------------------------------------
-- Repasses (um por UMP e ano, criados no congelamento)
-- ---------------------------------------------------------------------------
create table public.repasses (
  id uuid primary key default gen_random_uuid(),
  ump_id uuid not null references public.umps (id) on delete restrict,
  ano smallint not null references public.per_capita (ano) on delete restrict,
  qtd_ativos integer not null check (qtd_ativos >= 0),
  valor_devido_centavos bigint not null check (valor_devido_centavos >= 0),
  status public.status_repasse not null default 'pendente',
  lancamento_id uuid unique references public.lancamentos (id) on delete restrict,
  registrado_em timestamptz,
  confirmado_em timestamptz,
  confirmado_por uuid references public.perfis (id) on delete set null,
  criado_em timestamptz not null default now(),
  criado_por uuid references public.perfis (id) on delete set null,
  unique (ump_id, ano),
  constraint repasses_registrado_tem_lancamento check (
    (status = 'pendente' and lancamento_id is null)
    or (status = 'registrado' and lancamento_id is not null)
    or (status = 'confirmado' and (lancamento_id is not null or valor_devido_centavos = 0))
  )
);
comment on table public.repasses is 'Per capita devido por UMP. Valor zero nasce confirmado (nada a repassar).';

create trigger repasses_carimbo before insert or update on public.repasses
  for each row execute function privado.carimbar_criacao();
create trigger repasses_auditoria after insert or update on public.repasses
  for each row execute function privado.auditar();
create trigger repasses_nao_apagar before delete on public.repasses
  for each row execute function privado.nao_apagar();

alter table public.repasses enable row level security;
revoke all on public.repasses from anon, authenticated;
grant select on public.repasses to authenticated;
create policy repasses_ler on public.repasses for select to authenticated
  using (
    privado.tem_papel(ump_id, array['tesoureiro_ump', 'presidente_ump']::public.papel[])
    or (select privado.eh_federacao(array['admin_federacao', 'tesoureiro_federacao', 'mesa_federacao']::public.papel[]))
  );

-- ---------------------------------------------------------------------------
-- Funções auxiliares
-- ---------------------------------------------------------------------------
create function privado.exigir_tesoureiro_federacao()
returns void
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not privado.eh_federacao(array['tesoureiro_federacao']::public.papel[]) then
    raise exception 'Somente o tesoureiro da federação' using errcode = '42501';
  end if;
end;
$$;
revoke all on function privado.exigir_tesoureiro_federacao() from public;

create function privado.categoria_padrao(p_nome text, p_tipo public.tipo_lancamento)
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select id from public.categorias where ump_id is null and nome = p_nome and tipo = p_tipo
$$;
revoke all on function privado.categoria_padrao(text, public.tipo_lancamento) from public;

-- Último dia da competência: fim do mês (mensal) ou do ano (anual).
create function privado.fim_competencia(p_competencia date, p_modalidade public.modalidade_contribuicao)
returns date
language sql
immutable
set search_path = ''
as $$
  select (p_competencia + case when p_modalidade = 'anual' then interval '1 year' else interval '1 month' end
          - interval '1 day')::date
$$;
revoke all on function privado.fim_competencia(date, public.modalidade_contribuicao) from public;

-- Nome da competência para a descrição do lançamento: "12/2026" ou "2026".
create function privado.rotulo_competencia(p_competencia date, p_modalidade public.modalidade_contribuicao)
returns text
language sql
immutable
set search_path = ''
as $$
  select case when p_modalidade = 'anual' then 'Anuidade ' || to_char(p_competencia, 'YYYY')
              else 'Mensalidade ' || to_char(p_competencia, 'MM/YYYY') end
$$;
revoke all on function privado.rotulo_competencia(date, public.modalidade_contribuicao) from public;

-- ---------------------------------------------------------------------------
-- RPCs de contribuição (tesoureiro da UMP)
-- ---------------------------------------------------------------------------
-- Vale da competência informada (1º do mês; padrão: mês atual) em diante.
-- Não altera competências que já têm cobrança gerada.
create function public.definir_contribuicao(
  p_ump uuid,
  p_modalidade public.modalidade_contribuicao,
  p_valor_centavos bigint,
  p_inclui_cooperadores boolean default true,
  p_vigente_desde date default null
)
returns public.config_contribuicao
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_desde date := coalesce(p_vigente_desde, date_trunc('month', privado.hoje())::date);
  v_linha public.config_contribuicao;
begin
  perform privado.exigir_tesoureiro(p_ump);
  if extract(day from v_desde) <> 1 then
    raise exception 'A vigência começa no primeiro dia do mês' using errcode = '22023';
  end if;
  if p_modalidade = 'anual' and extract(month from v_desde) <> 1 then
    raise exception 'Anuidade vale a partir de janeiro' using errcode = '22023';
  end if;
  if coalesce(p_valor_centavos, 0) <= 0 then
    raise exception 'Informe um valor maior que zero' using errcode = '22023';
  end if;
  if exists (select 1 from public.cobrancas where ump_id = p_ump and competencia >= v_desde) then
    raise exception 'Já há cobranças geradas a partir de %; a mudança vale para as próximas competências',
      to_char(v_desde, 'MM/YYYY') using errcode = '55000';
  end if;
  insert into public.config_contribuicao (ump_id, modalidade, valor_centavos, inclui_cooperadores, vigente_desde)
  values (p_ump, p_modalidade, p_valor_centavos, coalesce(p_inclui_cooperadores, true), v_desde)
  on conflict (ump_id, vigente_desde) do update
    set modalidade = excluded.modalidade,
        valor_centavos = excluded.valor_centavos,
        inclui_cooperadores = excluded.inclui_cooperadores
  returning * into v_linha;
  return v_linha;
end;
$$;

-- Gera as cobranças da competência para os sócios arrolados admitidos até o fim dela.
-- Idempotente: quem já tem cobrança na competência não ganha outra. Retorna quantas foram criadas.
create function public.gerar_cobrancas(p_ump uuid, p_competencia date)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_cfg public.config_contribuicao;
  v_qtd integer;
begin
  perform privado.exigir_tesoureiro(p_ump);
  if p_competencia is null or extract(day from p_competencia) <> 1 then
    raise exception 'Competência inválida (use o primeiro dia do mês)' using errcode = '22023';
  end if;
  if p_competencia > privado.hoje() then
    raise exception 'Não se gera cobrança de competência futura' using errcode = '22023';
  end if;
  select * into v_cfg from public.config_contribuicao
   where ump_id = p_ump and vigente_desde <= p_competencia
   order by vigente_desde desc limit 1;
  if not found then
    raise exception 'Defina a contribuição da UMP antes de gerar cobranças' using errcode = '55000';
  end if;
  if v_cfg.modalidade = 'anual' and extract(month from p_competencia) <> 1 then
    raise exception 'Na anuidade, a competência é janeiro' using errcode = '22023';
  end if;

  insert into public.cobrancas (ump_id, socio_id, competencia, modalidade, valor_centavos)
  select p_ump, s.id, p_competencia, v_cfg.modalidade, v_cfg.valor_centavos
    from public.socios s
   where s.ump_id = p_ump
     and s.situacao = 'arrolado'
     and s.admitido_em <= privado.fim_competencia(p_competencia, v_cfg.modalidade)
     and (s.categoria = 'ativo' or v_cfg.inclui_cooperadores)
  on conflict (socio_id, competencia) do nothing;
  get diagnostics v_qtd = row_count;
  return v_qtd;
end;
$$;

-- Baixa: cria a entrada "Contribuições dos sócios" ligada à cobrança, na mesma transação.
create function public.baixar_cobranca(
  p_cobranca_id uuid,
  p_data date,
  p_forma_pagamento public.forma_pagamento
)
returns public.lancamentos
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_cob public.cobrancas;
  v_nome text;
  v_lanc public.lancamentos;
begin
  select * into v_cob from public.cobrancas where id = p_cobranca_id for update;
  if not found then
    raise exception 'Cobrança não encontrada' using errcode = '42501';
  end if;
  perform privado.exigir_tesoureiro(v_cob.ump_id);
  if v_cob.status <> 'pendente' then
    raise exception 'Só se dá baixa em cobrança pendente' using errcode = '55000';
  end if;
  if p_data is null or p_data > privado.hoje() then
    raise exception 'Data do pagamento inválida ou no futuro' using errcode = '22023';
  end if;
  select nome into v_nome from public.socios where id = v_cob.socio_id;

  v_lanc := privado.inserir_lancamento(
    v_cob.ump_id, p_data, 'entrada', privado.categoria_padrao('Contribuições dos sócios', 'entrada'),
    left(privado.rotulo_competencia(v_cob.competencia, v_cob.modalidade) || ' - ' || v_nome, 200),
    v_cob.valor_centavos, p_forma_pagamento, v_cob.socio_id, v_cob.id, null);

  update public.cobrancas set status = 'paga', lancamento_id = v_lanc.id where id = v_cob.id;
  return v_lanc;
end;
$$;

create function public.isentar_cobranca(p_cobranca_id uuid, p_motivo text)
returns public.cobrancas
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_cob public.cobrancas;
begin
  select * into v_cob from public.cobrancas where id = p_cobranca_id for update;
  if not found then
    raise exception 'Cobrança não encontrada' using errcode = '42501';
  end if;
  perform privado.exigir_tesoureiro(v_cob.ump_id);
  if v_cob.status <> 'pendente' then
    raise exception 'Só se isenta cobrança pendente' using errcode = '55000';
  end if;
  if char_length(btrim(coalesce(p_motivo, ''))) < 3 then
    raise exception 'Informe o motivo da isenção' using errcode = '22023';
  end if;
  update public.cobrancas set status = 'isenta', isencao_motivo = left(btrim(p_motivo), 300)
   where id = v_cob.id
  returning * into v_cob;
  return v_cob;
end;
$$;

create function public.cancelar_isencao(p_cobranca_id uuid)
returns public.cobrancas
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_cob public.cobrancas;
begin
  select * into v_cob from public.cobrancas where id = p_cobranca_id for update;
  if not found then
    raise exception 'Cobrança não encontrada' using errcode = '42501';
  end if;
  perform privado.exigir_tesoureiro(v_cob.ump_id);
  if v_cob.status <> 'isenta' then
    raise exception 'A cobrança não está isenta' using errcode = '55000';
  end if;
  update public.cobrancas set status = 'pendente', isencao_motivo = null
   where id = v_cob.id
  returning * into v_cob;
  return v_cob;
end;
$$;

-- ---------------------------------------------------------------------------
-- RPCs do per capita
-- ---------------------------------------------------------------------------
create function public.definir_per_capita(
  p_ano integer,
  p_valor_centavos bigint,
  p_data_corte date,
  p_prazo date,
  p_conta_cooperadores boolean default false
)
returns public.per_capita
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_linha public.per_capita;
begin
  perform privado.exigir_tesoureiro_federacao();
  if coalesce(p_valor_centavos, 0) <= 0 then
    raise exception 'Informe um valor maior que zero' using errcode = '22023';
  end if;
  if p_data_corte is null or p_prazo is null or p_prazo < p_data_corte then
    raise exception 'O prazo precisa ser igual ou posterior à data de corte' using errcode = '22023';
  end if;
  if exists (select 1 from public.per_capita where ano = p_ano and congelado_em is not null) then
    raise exception 'O per capita de % já foi congelado', p_ano using errcode = '55000';
  end if;
  insert into public.per_capita (ano, valor_centavos, data_corte, prazo, conta_cooperadores)
  values (p_ano, p_valor_centavos, p_data_corte, p_prazo, coalesce(p_conta_cooperadores, false))
  on conflict (ano) do update
    set valor_centavos = excluded.valor_centavos,
        data_corte = excluded.data_corte,
        prazo = excluded.prazo,
        conta_cooperadores = excluded.conta_cooperadores
  returning * into v_linha;
  return v_linha;
end;
$$;

-- A partir da data de corte: conta os sócios de cada UMP ativa naquela data e cria os repasses.
-- A contagem usa admissão e desligamento (datas); a categoria é a do cadastro no momento do congelamento.
create function public.congelar_per_capita(p_ano integer)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_pc public.per_capita;
  v_qtd integer;
begin
  perform privado.exigir_tesoureiro_federacao();
  select * into v_pc from public.per_capita where ano = p_ano for update;
  if not found then
    raise exception 'Defina o per capita de % antes de congelar', p_ano using errcode = '55000';
  end if;
  if v_pc.congelado_em is not null then
    raise exception 'O per capita de % já foi congelado', p_ano using errcode = '55000';
  end if;
  if privado.hoje() < v_pc.data_corte then
    raise exception 'O congelamento só é feito a partir da data de corte (%)', to_char(v_pc.data_corte, 'DD/MM/YYYY')
      using errcode = '55000';
  end if;

  insert into public.repasses (ump_id, ano, qtd_ativos, valor_devido_centavos, status, confirmado_em)
  select c.ump_id, v_pc.ano, c.qtd, c.qtd * v_pc.valor_centavos,
         case when c.qtd = 0 then 'confirmado' else 'pendente' end::public.status_repasse,
         case when c.qtd = 0 then now() end
    from (
      select u.id as ump_id,
             count(s.id) filter (
               where s.admitido_em <= v_pc.data_corte
                 and (s.desligado_em is null or s.desligado_em > v_pc.data_corte)
                 and (s.categoria = 'ativo' or v_pc.conta_cooperadores)
             )::integer as qtd
        from public.umps u
        left join public.socios s on s.ump_id = u.id
       where u.status = 'ativa'
       group by u.id
    ) c;
  get diagnostics v_qtd = row_count;

  update public.per_capita set congelado_em = now(), congelado_por = (select auth.uid()) where id = v_pc.id;
  return v_qtd;
end;
$$;

-- Tesoureiro da UMP: registra a saída "Per capita à federação". O comprovante segue o fluxo da Fase 4.
create function public.registrar_repasse(
  p_repasse_id uuid,
  p_data date,
  p_forma_pagamento public.forma_pagamento
)
returns public.lancamentos
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_rep public.repasses;
  v_lanc public.lancamentos;
begin
  select * into v_rep from public.repasses where id = p_repasse_id for update;
  if not found then
    raise exception 'Repasse não encontrado' using errcode = '42501';
  end if;
  perform privado.exigir_tesoureiro(v_rep.ump_id);
  if v_rep.status <> 'pendente' then
    raise exception 'Este repasse já foi registrado' using errcode = '55000';
  end if;
  if p_data is null or p_data > privado.hoje() then
    raise exception 'Data do repasse inválida ou no futuro' using errcode = '22023';
  end if;

  v_lanc := privado.inserir_lancamento(
    v_rep.ump_id, p_data, 'saida', privado.categoria_padrao('Per capita à federação', 'saida'),
    'Per capita ' || v_rep.ano || ' à federação (' || v_rep.qtd_ativos || ' sócios)',
    v_rep.valor_devido_centavos, p_forma_pagamento, null, null, null);

  update public.repasses
     set status = 'registrado', lancamento_id = v_lanc.id, registrado_em = now()
   where id = v_rep.id;
  return v_lanc;
end;
$$;

create function public.confirmar_repasse(p_repasse_id uuid)
returns public.repasses
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_rep public.repasses;
begin
  perform privado.exigir_tesoureiro_federacao();
  update public.repasses
     set status = 'confirmado', confirmado_em = now(), confirmado_por = (select auth.uid())
   where id = p_repasse_id and status = 'registrado'
  returning * into v_rep;
  if v_rep.id is null then
    raise exception 'Só se confirma repasse registrado pela UMP' using errcode = '55000';
  end if;
  return v_rep;
end;
$$;

-- ---------------------------------------------------------------------------
-- Estorno (substitui o da Fase 4): estornar a baixa reabre a cobrança; estornar o repasse
-- registrado o devolve a pendente; repasse já confirmado pela federação não se estorna.
-- ---------------------------------------------------------------------------
create or replace function public.estornar_lancamento(p_lancamento_id uuid, p_motivo text)
returns public.lancamentos
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_orig public.lancamentos;
  v_rep public.repasses;
begin
  select * into v_orig from public.lancamentos where id = p_lancamento_id;
  if not found then
    raise exception 'Lançamento não encontrado' using errcode = '42501';
  end if;
  perform privado.exigir_tesoureiro(v_orig.ump_id);
  if v_orig.estorno_de is not null then
    raise exception 'Um estorno não pode ser estornado' using errcode = '55000';
  end if;
  if exists (select 1 from public.lancamentos where estorno_de = v_orig.id) then
    raise exception 'Lançamento % já foi estornado', v_orig.codigo using errcode = '55000';
  end if;
  if char_length(btrim(coalesce(p_motivo, ''))) < 3 then
    raise exception 'Informe o motivo do estorno' using errcode = '22023';
  end if;

  select * into v_rep from public.repasses where lancamento_id = v_orig.id for update;
  if found then
    if v_rep.status = 'confirmado' then
      raise exception 'Repasse já confirmado pela federação não se estorna' using errcode = '55000';
    end if;
    update public.repasses set status = 'pendente', lancamento_id = null, registrado_em = null where id = v_rep.id;
  end if;
  if v_orig.cobranca_id is not null then
    update public.cobrancas set status = 'pendente', lancamento_id = null
     where id = v_orig.cobranca_id and lancamento_id = v_orig.id;
  end if;

  return privado.inserir_lancamento(
    v_orig.ump_id,
    least(privado.hoje(), make_date(v_orig.ano, 12, 31)),
    case when v_orig.tipo = 'entrada' then 'saida' else 'entrada' end::public.tipo_lancamento,
    v_orig.categoria_id,
    left('Estorno de ' || v_orig.codigo || ': ' || btrim(p_motivo), 200),
    v_orig.valor_centavos,
    v_orig.forma_pagamento,
    v_orig.socio_id,
    null,
    v_orig.id
  );
end;
$$;

-- ---------------------------------------------------------------------------
-- Ligar o cadastro de sócio à conta do próprio sócio (para ele ver a sua situação).
-- Só o admin da federação; a conta precisa ter vínculo vigente de sócio na mesma UMP.
-- ---------------------------------------------------------------------------
create function public.ligar_socio_conta(p_socio_id uuid, p_perfil_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_ump uuid;
begin
  if not privado.eh_admin() then
    raise exception 'Somente o administrador da federação liga sócio a conta' using errcode = '42501';
  end if;
  select ump_id into v_ump from public.socios where id = p_socio_id;
  if not found then
    raise exception 'Sócio não encontrado' using errcode = '22023';
  end if;
  if p_perfil_id is not null and not exists (
    select 1 from public.vinculos v join public.perfis p on p.id = v.perfil_id
     where v.perfil_id = p_perfil_id and v.ump_id = v_ump and v.papel = 'socio' and p.status = 'ativo'
       and v.encerrado_em is null and v.inicio <= privado.hoje() and (v.fim is null or v.fim >= privado.hoje())
  ) then
    raise exception 'A conta precisa ter vínculo de sócio nesta UMP' using errcode = '22023';
  end if;
  update public.socios set perfil_id = p_perfil_id where id = p_socio_id;
end;
$$;

do $$
declare
  f text;
begin
  foreach f in array array[
    'public.definir_contribuicao(uuid, public.modalidade_contribuicao, bigint, boolean, date)',
    'public.gerar_cobrancas(uuid, date)',
    'public.baixar_cobranca(uuid, date, public.forma_pagamento)',
    'public.isentar_cobranca(uuid, text)',
    'public.cancelar_isencao(uuid)',
    'public.definir_per_capita(integer, bigint, date, date, boolean)',
    'public.congelar_per_capita(integer)',
    'public.registrar_repasse(uuid, date, public.forma_pagamento)',
    'public.confirmar_repasse(uuid)',
    'public.estornar_lancamento(uuid, text)',
    'public.ligar_socio_conta(uuid, uuid)'
  ] loop
    execute format('revoke all on function %s from public, anon, authenticated', f);
    execute format('grant execute on function %s to authenticated', f);
  end loop;
end;
$$;

-- ---------------------------------------------------------------------------
-- Auditoria: cobranças e configuração ficam com a UMP; repasses e per capita, também com a federação.
-- ---------------------------------------------------------------------------
drop policy auditoria_ler on public.auditoria;
create policy auditoria_ler on public.auditoria for select to authenticated
  using (
    case
      when tabela = 'socios' then privado.tem_papel(
        coalesce((depois ->> 'ump_id')::uuid, (antes ->> 'ump_id')::uuid),
        array['presidente_ump', 'secretario_ump']::public.papel[])
      when tabela in ('lancamentos', 'comprovantes', 'cobrancas', 'config_contribuicao') then privado.tem_papel(
        coalesce((depois ->> 'ump_id')::uuid, (antes ->> 'ump_id')::uuid),
        array['presidente_ump', 'tesoureiro_ump']::public.papel[])
      when tabela = 'exercicios' then
        privado.tem_papel(
          coalesce((depois ->> 'ump_id')::uuid, (antes ->> 'ump_id')::uuid),
          array['presidente_ump', 'tesoureiro_ump']::public.papel[])
        or (select privado.eh_admin())
      when tabela = 'repasses' then
        privado.tem_papel(
          coalesce((depois ->> 'ump_id')::uuid, (antes ->> 'ump_id')::uuid),
          array['presidente_ump', 'tesoureiro_ump']::public.papel[])
        or (select privado.eh_federacao(array['admin_federacao', 'tesoureiro_federacao']::public.papel[]))
      when tabela = 'per_capita' then
        (select privado.eh_federacao(array['admin_federacao', 'tesoureiro_federacao']::public.papel[]))
      else (select privado.eh_admin())
    end
  );
