-- Fase 3: sócios das UMPs e configurações da federação.
-- Quem vê: secretário (gerencia), presidente e tesoureiro (leem) da própria UMP; o sócio vê o próprio cadastro.
-- A federação (inclusive o admin) só vê totais, pela função totais_socios().

-- ---------------------------------------------------------------------------
-- Configurações da federação (linha única)
-- ---------------------------------------------------------------------------
create table public.configuracoes (
  id uuid primary key default gen_random_uuid(),
  -- Faixa etária de referência do GTSI: fora dela o app avisa, sem bloquear.
  faixa_idade_min smallint not null default 19 check (faixa_idade_min between 0 and 120),
  faixa_idade_max smallint not null default 35 check (faixa_idade_max between 0 and 120),
  criado_em timestamptz not null default now(),
  criado_por uuid references public.perfis (id) on delete set null,
  constraint configuracoes_faixa check (faixa_idade_min <= faixa_idade_max)
);
comment on table public.configuracoes is 'Parâmetros da federação editáveis pelo admin (linha única).';
-- Linha única.
create unique index configuracoes_unica on public.configuracoes ((true));
insert into public.configuracoes default values;

create trigger configuracoes_carimbo before insert or update on public.configuracoes
  for each row execute function privado.carimbar_criacao();
create trigger configuracoes_auditoria after insert or update or delete on public.configuracoes
  for each row execute function privado.auditar();

alter table public.configuracoes enable row level security;
revoke all on public.configuracoes from anon, authenticated;
grant select on public.configuracoes to authenticated;
grant update (faixa_idade_min, faixa_idade_max) on public.configuracoes to authenticated;
create policy configuracoes_ler on public.configuracoes for select to authenticated using (true);
create policy configuracoes_alterar on public.configuracoes for update to authenticated
  using ((select privado.eh_admin()))
  with check ((select privado.eh_admin()));

-- ---------------------------------------------------------------------------
-- Sócios
-- ---------------------------------------------------------------------------
create type public.categoria_socio as enum ('ativo', 'cooperador');
create type public.situacao_socio as enum ('arrolado', 'desligado');

create table public.socios (
  id uuid primary key default gen_random_uuid(),
  ump_id uuid not null references public.umps (id) on delete restrict,
  -- Ligação com a conta do próprio sócio (feita pela federação, nunca pelo cliente).
  perfil_id uuid references public.perfis (id) on delete set null,
  nome text not null check (char_length(btrim(nome)) between 2 and 120),
  data_nascimento date not null check (data_nascimento >= '1900-01-01'),
  categoria public.categoria_socio not null default 'ativo',
  situacao public.situacao_socio not null default 'arrolado',
  admitido_em date not null,
  desligado_em date,
  telefone text check (telefone ~ '^[0-9 ()+-]{8,20}$'),
  email text check (email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' and char_length(email) <= 200),
  criado_em timestamptz not null default now(),
  criado_por uuid references public.perfis (id) on delete set null,
  constraint socios_desligamento check ((situacao = 'desligado') = (desligado_em is not null)),
  constraint socios_periodo check (desligado_em is null or desligado_em >= admitido_em),
  constraint socios_admissao check (admitido_em >= data_nascimento)
);
create index socios_ump_idx on public.socios (ump_id);
create unique index socios_perfil_ump_idx on public.socios (ump_id, perfil_id) where perfil_id is not null;
-- Evita cadastro duplicado (inclusive na importação por CSV).
create unique index socios_unico_idx on public.socios (ump_id, lower(nome), data_nascimento);
comment on table public.socios is 'Sócios das UMPs. Dado pessoal sensível (vínculo religioso): mínimo necessário, sem CPF/RG.';

create trigger socios_carimbo before insert or update on public.socios
  for each row execute function privado.carimbar_criacao();
create trigger socios_auditoria after insert or update or delete on public.socios
  for each row execute function privado.auditar();

-- UMP desativada é somente leitura; sócio não muda de UMP; nascimento não pode ser no futuro.
create function privado.socios_validar()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if not privado.ump_ativa(case when tg_op = 'DELETE' then old.ump_id else new.ump_id end) then
    raise exception 'UMP desativada: somente leitura' using errcode = '55000';
  end if;
  if tg_op = 'DELETE' then
    return old;
  end if;
  if tg_op = 'UPDATE' and new.ump_id <> old.ump_id then
    raise exception 'O sócio não muda de UMP; desligue e cadastre na outra' using errcode = '55000';
  end if;
  if new.data_nascimento > privado.hoje() then
    raise exception 'Data de nascimento no futuro' using errcode = '23514';
  end if;
  new.nome := btrim(new.nome);
  new.email := nullif(lower(btrim(new.email)), '');
  new.telefone := nullif(btrim(new.telefone), '');
  return new;
end;
$$;
revoke all on function privado.socios_validar() from public;
create trigger socios_validar before insert or update or delete on public.socios
  for each row execute function privado.socios_validar();

alter table public.socios enable row level security;
revoke all on public.socios from anon, authenticated;
grant select on public.socios to authenticated;
-- perfil_id fica de fora: o cliente não liga sócio a conta.
grant insert (ump_id, nome, data_nascimento, categoria, situacao, admitido_em, desligado_em, telefone, email)
  on public.socios to authenticated;
grant update (nome, data_nascimento, categoria, situacao, admitido_em, desligado_em, telefone, email)
  on public.socios to authenticated;
grant delete on public.socios to authenticated;

create policy socios_ler on public.socios for select to authenticated
  using (
    privado.tem_papel(ump_id, array['secretario_ump', 'presidente_ump', 'tesoureiro_ump']::public.papel[])
    or perfil_id = (select auth.uid())
  );
create policy socios_inserir on public.socios for insert to authenticated
  with check (privado.tem_papel(ump_id, array['secretario_ump']::public.papel[]));
create policy socios_alterar on public.socios for update to authenticated
  using (privado.tem_papel(ump_id, array['secretario_ump']::public.papel[]))
  with check (privado.tem_papel(ump_id, array['secretario_ump']::public.papel[]));
-- Sócio sai por desligamento (histórico). Excluir só corrige cadastro feito por engano no mesmo dia.
create policy socios_excluir on public.socios for delete to authenticated
  using (
    privado.tem_papel(ump_id, array['secretario_ump']::public.papel[])
    and (criado_em at time zone 'America/Fortaleza')::date = privado.hoje()
  );

-- ---------------------------------------------------------------------------
-- Totais para a federação (sem nomes)
-- ---------------------------------------------------------------------------
create function public.totais_socios()
returns table (ump_id uuid, ump_nome text, ump_status public.status_ump, ativos integer, cooperadores integer)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not privado.eh_federacao(array['admin_federacao', 'tesoureiro_federacao', 'mesa_federacao']::public.papel[]) then
    raise exception 'Somente a federação consulta os totais' using errcode = '42501';
  end if;
  return query
    select u.id, u.nome, u.status,
           count(s.id) filter (where s.categoria = 'ativo')::integer,
           count(s.id) filter (where s.categoria = 'cooperador')::integer
    from public.umps u
    left join public.socios s on s.ump_id = u.id and s.situacao = 'arrolado'
    group by u.id, u.nome, u.status
    order by u.nome;
end;
$$;
revoke all on function public.totais_socios() from public, anon, authenticated;
grant execute on function public.totais_socios() to authenticated;

-- ---------------------------------------------------------------------------
-- Auditoria: o histórico de sócios tem dados pessoais; a federação não lê.
-- Fica com o presidente e o secretário da UMP do sócio.
-- ---------------------------------------------------------------------------
drop policy auditoria_ler on public.auditoria;
create policy auditoria_ler on public.auditoria for select to authenticated
  using (
    case
      when tabela = 'socios' then privado.tem_papel(
        coalesce((depois ->> 'ump_id')::uuid, (antes ->> 'ump_id')::uuid),
        array['presidente_ump', 'secretario_ump']::public.papel[])
      else (select privado.eh_admin())
    end
  );
