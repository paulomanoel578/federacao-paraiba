-- Fase 4: tesouraria das UMPs.
-- Quem vê: tesoureiro e presidente da própria UMP. O tesoureiro lança, estorna e fecha o ano.
-- Reabrir um ano fechado: só o admin da federação, com motivo (fica na auditoria).
-- A federação não lê lançamentos: só o status e o saldo de cada UMP, por totais_tesouraria().
-- Lançamento não se apaga nem se altera: correção é por estorno, com número novo.

create type public.tipo_lancamento as enum ('entrada', 'saida');
create type public.forma_pagamento as enum ('dinheiro', 'pix', 'transferencia', 'cartao', 'outro');

-- ---------------------------------------------------------------------------
-- Categorias (ump_id nulo = padrão para todas as UMPs)
-- ---------------------------------------------------------------------------
create table public.categorias (
  id uuid primary key default gen_random_uuid(),
  ump_id uuid references public.umps (id) on delete restrict,
  nome text not null check (char_length(btrim(nome)) between 2 and 60),
  tipo public.tipo_lancamento not null,
  ativa boolean not null default true,
  criado_em timestamptz not null default now(),
  criado_por uuid references public.perfis (id) on delete set null
);
create unique index categorias_unica_idx on public.categorias
  (coalesce(ump_id, '00000000-0000-0000-0000-000000000000'::uuid), lower(btrim(nome)), tipo);
comment on table public.categorias is 'Categorias de lançamento. ump_id nulo = padrão da federação.';

insert into public.categorias (ump_id, nome, tipo) values
  (null, 'Contribuições dos sócios', 'entrada'),
  (null, 'Ofertas', 'entrada'),
  (null, 'Eventos', 'entrada'),
  (null, 'Doações', 'entrada'),
  (null, 'Outras entradas', 'entrada'),
  (null, 'Per capita à federação', 'saida'),
  (null, 'Eventos', 'saida'),
  (null, 'Material', 'saida'),
  (null, 'Transporte', 'saida'),
  (null, 'Outras saídas', 'saida');

create trigger categorias_carimbo before insert or update on public.categorias
  for each row execute function privado.carimbar_criacao();

create function privado.categorias_validar()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.ump_id is not null and not privado.ump_ativa(new.ump_id) then
    raise exception 'UMP desativada: somente leitura' using errcode = '55000';
  end if;
  if tg_op = 'UPDATE' and (new.ump_id is distinct from old.ump_id or new.tipo <> old.tipo) then
    raise exception 'A categoria não muda de UMP nem de tipo' using errcode = '55000';
  end if;
  new.nome := btrim(new.nome);
  return new;
end;
$$;
revoke all on function privado.categorias_validar() from public;
create trigger categorias_validar before insert or update on public.categorias
  for each row execute function privado.categorias_validar();

alter table public.categorias enable row level security;
revoke all on public.categorias from anon, authenticated;
grant select on public.categorias to authenticated;
grant insert (ump_id, nome, tipo) on public.categorias to authenticated;
grant update (nome, ativa) on public.categorias to authenticated;

create policy categorias_ler on public.categorias for select to authenticated
  using (
    ump_id is null
    or privado.tem_papel(ump_id, array['tesoureiro_ump', 'presidente_ump']::public.papel[])
  );
create policy categorias_inserir on public.categorias for insert to authenticated
  with check (ump_id is not null and privado.tem_papel(ump_id, array['tesoureiro_ump']::public.papel[]));
create policy categorias_alterar on public.categorias for update to authenticated
  using (ump_id is not null and privado.tem_papel(ump_id, array['tesoureiro_ump']::public.papel[]))
  with check (ump_id is not null and privado.tem_papel(ump_id, array['tesoureiro_ump']::public.papel[]));

-- ---------------------------------------------------------------------------
-- Exercícios (um por UMP e ano)
-- ---------------------------------------------------------------------------
create table public.exercicios (
  id uuid primary key default gen_random_uuid(),
  ump_id uuid not null references public.umps (id) on delete restrict,
  ano smallint not null check (ano between 2000 and 2100),
  saldo_inicial_centavos bigint not null default 0,
  ultimo_numero integer not null default 0 check (ultimo_numero >= 0),
  fechado_em timestamptz,
  fechado_por uuid references public.perfis (id) on delete set null,
  reaberto_em timestamptz,
  reaberto_motivo text check (char_length(reaberto_motivo) <= 300),
  criado_em timestamptz not null default now(),
  criado_por uuid references public.perfis (id) on delete set null,
  unique (ump_id, ano)
);
comment on column public.exercicios.ultimo_numero is 'Último número de lançamento usado no ano (só cresce; número não se reutiliza).';

create trigger exercicios_carimbo before insert or update on public.exercicios
  for each row execute function privado.carimbar_criacao();
-- Auditoria só do que importa (abertura, saldo inicial, fechamento, reabertura), não de cada número.
create trigger exercicios_auditoria_inserir after insert on public.exercicios
  for each row execute function privado.auditar();
create trigger exercicios_auditoria_alterar after update on public.exercicios
  for each row
  when (old.saldo_inicial_centavos is distinct from new.saldo_inicial_centavos
        or old.fechado_em is distinct from new.fechado_em)
  execute function privado.auditar();

create function privado.exercicios_validar()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'DELETE' then
    raise exception 'Exercício não se apaga' using errcode = '55000';
  end if;
  if tg_op = 'UPDATE' then
    if new.ump_id <> old.ump_id or new.ano <> old.ano then
      raise exception 'O exercício não muda de UMP nem de ano' using errcode = '55000';
    end if;
    if new.ultimo_numero < old.ultimo_numero then
      raise exception 'A numeração não volta' using errcode = '55000';
    end if;
  end if;
  return new;
end;
$$;
revoke all on function privado.exercicios_validar() from public;
create trigger exercicios_validar before update or delete on public.exercicios
  for each row execute function privado.exercicios_validar();

alter table public.exercicios enable row level security;
revoke all on public.exercicios from anon, authenticated;
grant select on public.exercicios to authenticated;
create policy exercicios_ler on public.exercicios for select to authenticated
  using (privado.tem_papel(ump_id, array['tesoureiro_ump', 'presidente_ump']::public.papel[]));

-- ---------------------------------------------------------------------------
-- Lançamentos (sem insert/update/delete pelo cliente)
-- ---------------------------------------------------------------------------
create table public.lancamentos (
  id uuid primary key default gen_random_uuid(),
  ump_id uuid not null,
  ano smallint not null,
  numero integer not null check (numero > 0),
  codigo text not null check (codigo ~ '^[0-9][0-9]{2,}$'),
  tipo public.tipo_lancamento not null,
  categoria_id uuid not null references public.categorias (id) on delete restrict,
  descricao text not null check (char_length(btrim(descricao)) between 2 and 200),
  valor_centavos bigint not null check (valor_centavos > 0),
  data date not null,
  forma_pagamento public.forma_pagamento not null,
  socio_id uuid references public.socios (id) on delete restrict,
  -- Fase 5 liga às cobranças (baixa de contribuição gera a entrada).
  cobranca_id uuid,
  estorno_de uuid unique references public.lancamentos (id) on delete restrict,
  criado_em timestamptz not null default now(),
  criado_por uuid references public.perfis (id) on delete set null,
  foreign key (ump_id, ano) references public.exercicios (ump_id, ano) on delete restrict,
  unique (ump_id, ano, numero),
  constraint lancamentos_data_no_ano check (extract(year from data) = ano)
);
create index lancamentos_ump_ano_idx on public.lancamentos (ump_id, ano, numero);
comment on table public.lancamentos is 'Livro caixa. Não se apaga nem se altera: correção por estorno (estorno_de).';

create trigger lancamentos_carimbo before insert on public.lancamentos
  for each row execute function privado.carimbar_criacao();
create trigger lancamentos_auditoria after insert on public.lancamentos
  for each row execute function privado.auditar();

create function privado.imutavel()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  raise exception 'Registro financeiro não se altera nem se apaga; use o estorno' using errcode = '55000';
end;
$$;
revoke all on function privado.imutavel() from public;
create trigger lancamentos_imutavel before update or delete on public.lancamentos
  for each row execute function privado.imutavel();

alter table public.lancamentos enable row level security;
revoke all on public.lancamentos from anon, authenticated;
grant select on public.lancamentos to authenticated;
create policy lancamentos_ler on public.lancamentos for select to authenticated
  using (privado.tem_papel(ump_id, array['tesoureiro_ump', 'presidente_ump']::public.papel[]));

-- ---------------------------------------------------------------------------
-- Comprovantes (arquivo no bucket privado `comprovantes`)
-- Caminho: {ump_id}/{ano}/{codigo}.{ext} (1º anexo) ou {codigo}-{ordem}.{ext}
-- ---------------------------------------------------------------------------
create table public.comprovantes (
  id uuid primary key default gen_random_uuid(),
  ump_id uuid not null references public.umps (id) on delete restrict,
  lancamento_id uuid not null references public.lancamentos (id) on delete restrict,
  ordem smallint not null check (ordem between 1 and 20),
  path text not null unique,
  mime text not null check (mime in ('application/pdf', 'image/jpeg', 'image/png')),
  tamanho_bytes integer not null check (tamanho_bytes between 1 and 5242880),
  criado_em timestamptz not null default now(),
  criado_por uuid references public.perfis (id) on delete set null,
  unique (lancamento_id, ordem)
);
create trigger comprovantes_carimbo before insert on public.comprovantes
  for each row execute function privado.carimbar_criacao();
create trigger comprovantes_auditoria after insert on public.comprovantes
  for each row execute function privado.auditar();
create trigger comprovantes_imutavel before update or delete on public.comprovantes
  for each row execute function privado.imutavel();

alter table public.comprovantes enable row level security;
revoke all on public.comprovantes from anon, authenticated;
grant select on public.comprovantes to authenticated;
create policy comprovantes_ler on public.comprovantes for select to authenticated
  using (privado.tem_papel(ump_id, array['tesoureiro_ump', 'presidente_ump']::public.papel[]));

-- ---------------------------------------------------------------------------
-- Funções auxiliares
-- ---------------------------------------------------------------------------
-- 2026, 1 -> '601'; 2026, 100 -> '6100'; 2030, 5 -> '005'.
create function privado.codigo_lancamento(p_ano integer, p_numero integer)
returns text
language sql
immutable
set search_path = ''
as $$
  select (p_ano % 10)::text || lpad(p_numero::text, greatest(2, length(p_numero::text)), '0')
$$;
revoke all on function privado.codigo_lancamento(integer, integer) from public;

create function privado.exigir_tesoureiro(p_ump uuid)
returns void
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not privado.tem_papel(p_ump, array['tesoureiro_ump']::public.papel[]) then
    raise exception 'Somente o tesoureiro da UMP' using errcode = '42501';
  end if;
  if not privado.ump_ativa(p_ump) then
    raise exception 'UMP desativada: somente leitura' using errcode = '55000';
  end if;
end;
$$;
revoke all on function privado.exigir_tesoureiro(uuid) from public;

-- Saldo final de um exercício: inicial + entradas - saídas (estornos incluídos, pelo tipo).
create function privado.saldo_exercicio(p_ump uuid, p_ano integer)
returns bigint
language sql
stable
security definer
set search_path = ''
as $$
  select e.saldo_inicial_centavos
         + coalesce(sum(case when l.tipo = 'entrada' then l.valor_centavos else -l.valor_centavos end), 0)
  from public.exercicios e
  left join public.lancamentos l on l.ump_id = e.ump_id and l.ano = e.ano
  where e.ump_id = p_ump and e.ano = p_ano
  group by e.saldo_inicial_centavos
$$;
revoke all on function privado.saldo_exercicio(uuid, integer) from public;

-- Grava o lançamento com número atômico. Não valida papel: só é chamada pelas RPCs abaixo.
create function privado.inserir_lancamento(
  p_ump uuid, p_data date, p_tipo public.tipo_lancamento, p_categoria uuid, p_descricao text,
  p_valor bigint, p_forma public.forma_pagamento, p_socio uuid, p_cobranca uuid, p_estorno_de uuid
)
returns public.lancamentos
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_ano integer := extract(year from p_data)::integer;
  v_numero integer;
  v_linha public.lancamentos;
begin
  -- A linha do exercício fica travada até o fim da transação: dois lançamentos simultâneos
  -- nunca recebem o mesmo número.
  update public.exercicios
     set ultimo_numero = ultimo_numero + 1
   where ump_id = p_ump and ano = v_ano and fechado_em is null
  returning ultimo_numero into v_numero;
  if v_numero is null then
    raise exception 'O exercício de % não está aberto', v_ano using errcode = '55000';
  end if;

  insert into public.lancamentos
    (ump_id, ano, numero, codigo, tipo, categoria_id, descricao, valor_centavos, data,
     forma_pagamento, socio_id, cobranca_id, estorno_de)
  values
    (p_ump, v_ano, v_numero, privado.codigo_lancamento(v_ano, v_numero), p_tipo, p_categoria,
     btrim(p_descricao), p_valor, p_data, p_forma, p_socio, p_cobranca, p_estorno_de)
  returning * into v_linha;
  return v_linha;
end;
$$;
revoke all on function privado.inserir_lancamento(uuid, date, public.tipo_lancamento, uuid, text, bigint,
  public.forma_pagamento, uuid, uuid, uuid) from public;

-- ---------------------------------------------------------------------------
-- RPCs (validam o papel por dentro)
-- ---------------------------------------------------------------------------
-- Saldo inicial nulo: usa o saldo final do ano anterior (que precisa estar fechado); sem ano anterior, zero.
create function public.abrir_exercicio(p_ump uuid, p_ano integer, p_saldo_inicial_centavos bigint default null)
returns public.exercicios
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_anterior public.exercicios;
  v_saldo bigint := p_saldo_inicial_centavos;
  v_linha public.exercicios;
begin
  perform privado.exigir_tesoureiro(p_ump);
  if p_ano > extract(year from privado.hoje()) then
    raise exception 'Não se abre exercício de ano futuro' using errcode = '22023';
  end if;
  if v_saldo is null then
    select * into v_anterior from public.exercicios where ump_id = p_ump and ano = p_ano - 1;
    if found then
      if v_anterior.fechado_em is null then
        raise exception 'Feche o ano anterior ou informe o saldo inicial' using errcode = '55000';
      end if;
      v_saldo := privado.saldo_exercicio(p_ump, p_ano - 1);
    else
      v_saldo := 0;
    end if;
  end if;
  insert into public.exercicios (ump_id, ano, saldo_inicial_centavos)
  values (p_ump, p_ano, v_saldo)
  returning * into v_linha;
  return v_linha;
end;
$$;

-- Ajuste do saldo inicial: só enquanto o ano está aberto e sem lançamentos.
create function public.definir_saldo_inicial(p_ump uuid, p_ano integer, p_saldo_inicial_centavos bigint)
returns public.exercicios
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_linha public.exercicios;
begin
  perform privado.exigir_tesoureiro(p_ump);
  update public.exercicios
     set saldo_inicial_centavos = p_saldo_inicial_centavos
   where ump_id = p_ump and ano = p_ano and fechado_em is null and ultimo_numero = 0
  returning * into v_linha;
  if v_linha.id is null then
    raise exception 'O saldo inicial só muda com o ano aberto e sem lançamentos' using errcode = '55000';
  end if;
  return v_linha;
end;
$$;

create function public.registrar_lancamento(
  p_ump uuid,
  p_data date,
  p_tipo public.tipo_lancamento,
  p_categoria_id uuid,
  p_descricao text,
  p_valor_centavos bigint,
  p_forma_pagamento public.forma_pagamento,
  p_socio_id uuid default null
)
returns public.lancamentos
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform privado.exigir_tesoureiro(p_ump);
  if p_data is null or p_data > privado.hoje() then
    raise exception 'Data do lançamento inválida ou no futuro' using errcode = '22023';
  end if;
  if not exists (
    select 1 from public.categorias c
    where c.id = p_categoria_id and c.tipo = p_tipo and c.ativa
      and (c.ump_id is null or c.ump_id = p_ump)
  ) then
    raise exception 'Categoria inválida para este tipo de lançamento' using errcode = '22023';
  end if;
  if p_socio_id is not null
     and not exists (select 1 from public.socios s where s.id = p_socio_id and s.ump_id = p_ump) then
    raise exception 'Sócio não pertence a esta UMP' using errcode = '22023';
  end if;
  return privado.inserir_lancamento(p_ump, p_data, p_tipo, p_categoria_id, p_descricao, p_valor_centavos,
    p_forma_pagamento, p_socio_id, null, null);
end;
$$;

-- Estorno: lançamento de tipo oposto, mesmo valor e categoria, número novo, no mesmo exercício.
create function public.estornar_lancamento(p_lancamento_id uuid, p_motivo text)
returns public.lancamentos
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_orig public.lancamentos;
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

create function public.fechar_exercicio(p_ump uuid, p_ano integer)
returns public.exercicios
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_linha public.exercicios;
begin
  perform privado.exigir_tesoureiro(p_ump);
  update public.exercicios
     set fechado_em = now(), fechado_por = (select auth.uid())
   where ump_id = p_ump and ano = p_ano and fechado_em is null
  returning * into v_linha;
  if v_linha.id is null then
    raise exception 'Exercício inexistente ou já fechado' using errcode = '55000';
  end if;
  return v_linha;
end;
$$;

-- Só o admin da federação reabre, com motivo. O próximo ano, se já aberto com o saldo herdado,
-- não é recalculado sozinho: o tesoureiro confere.
create function public.reabrir_exercicio(p_ump uuid, p_ano integer, p_motivo text)
returns public.exercicios
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_linha public.exercicios;
begin
  if not privado.eh_admin() then
    raise exception 'Somente o administrador da federação reabre um exercício' using errcode = '42501';
  end if;
  if char_length(btrim(coalesce(p_motivo, ''))) < 3 then
    raise exception 'Informe o motivo da reabertura' using errcode = '22023';
  end if;
  update public.exercicios
     set fechado_em = null, fechado_por = null, reaberto_em = now(), reaberto_motivo = left(btrim(p_motivo), 300)
   where ump_id = p_ump and ano = p_ano and fechado_em is not null
  returning * into v_linha;
  if v_linha.id is null then
    raise exception 'Exercício inexistente ou não está fechado' using errcode = '55000';
  end if;
  return v_linha;
end;
$$;

-- Liga um arquivo já enviado ao Storage ao lançamento. Tamanho e tipo vêm do servidor, não do cliente.
create function public.registrar_comprovante(p_lancamento_id uuid, p_path text)
returns public.comprovantes
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_lanc public.lancamentos;
  v_obj storage.objects;
  v_partes text[];
  v_ordem integer;
  v_linha public.comprovantes;
begin
  select * into v_lanc from public.lancamentos where id = p_lancamento_id;
  if not found then
    raise exception 'Lançamento não encontrado' using errcode = '42501';
  end if;
  perform privado.exigir_tesoureiro(v_lanc.ump_id);

  v_partes := regexp_match(p_path, '^([0-9a-f-]{36})/([0-9]{4})/([0-9]+)(?:-([0-9]+))?\.(pdf|jpg|png)$');
  if v_partes is null or v_partes[1] <> v_lanc.ump_id::text or v_partes[2] <> v_lanc.ano::text
     or v_partes[3] <> v_lanc.codigo then
    raise exception 'Caminho do comprovante não corresponde ao lançamento' using errcode = '22023';
  end if;
  v_ordem := coalesce(v_partes[4]::integer, 1);
  if v_ordem = 1 and v_partes[4] is not null then
    raise exception 'O primeiro anexo não leva sufixo' using errcode = '22023';
  end if;

  select * into v_obj from storage.objects where bucket_id = 'comprovantes' and name = p_path;
  if not found then
    raise exception 'Arquivo não encontrado no armazenamento' using errcode = '22023';
  end if;

  insert into public.comprovantes (ump_id, lancamento_id, ordem, path, mime, tamanho_bytes)
  values (
    v_lanc.ump_id, v_lanc.id, v_ordem, p_path,
    coalesce(v_obj.metadata ->> 'mimetype', ''),
    coalesce((v_obj.metadata ->> 'size')::integer, 0)
  )
  returning * into v_linha;
  return v_linha;
end;
$$;

create function public.resumo_tesouraria(p_ump uuid, p_ano integer)
returns table (
  saldo_inicial_centavos bigint, entradas_centavos bigint, saidas_centavos bigint,
  saldo_centavos bigint, lancamentos integer, fechado boolean
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not privado.tem_papel(p_ump, array['tesoureiro_ump', 'presidente_ump']::public.papel[]) then
    raise exception 'Somente o tesoureiro ou o presidente da UMP' using errcode = '42501';
  end if;
  return query
    select e.saldo_inicial_centavos,
           coalesce(sum(l.valor_centavos) filter (where l.tipo = 'entrada'), 0)::bigint,
           coalesce(sum(l.valor_centavos) filter (where l.tipo = 'saida'), 0)::bigint,
           (e.saldo_inicial_centavos
             + coalesce(sum(l.valor_centavos) filter (where l.tipo = 'entrada'), 0)
             - coalesce(sum(l.valor_centavos) filter (where l.tipo = 'saida'), 0))::bigint,
           count(l.id)::integer,
           e.fechado_em is not null
    from public.exercicios e
    left join public.lancamentos l on l.ump_id = e.ump_id and l.ano = e.ano
    where e.ump_id = p_ump and e.ano = p_ano
    group by e.saldo_inicial_centavos, e.fechado_em;
end;
$$;

-- Federação: só status e saldo por UMP, sem lançamentos.
create function public.totais_tesouraria(p_ano integer)
returns table (ump_id uuid, ump_nome text, aberto boolean, fechado boolean, saldo_centavos bigint)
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
    select u.id, u.nome,
           e.id is not null,
           coalesce(e.fechado_em is not null, false),
           case when e.id is null then null else privado.saldo_exercicio(u.id, p_ano) end
    from public.umps u
    left join public.exercicios e on e.ump_id = u.id and e.ano = p_ano
    order by u.nome;
end;
$$;

do $$
declare
  f text;
begin
  foreach f in array array[
    'public.abrir_exercicio(uuid, integer, bigint)',
    'public.definir_saldo_inicial(uuid, integer, bigint)',
    'public.registrar_lancamento(uuid, date, public.tipo_lancamento, uuid, text, bigint, public.forma_pagamento, uuid)',
    'public.estornar_lancamento(uuid, text)',
    'public.fechar_exercicio(uuid, integer)',
    'public.reabrir_exercicio(uuid, integer, text)',
    'public.registrar_comprovante(uuid, text)',
    'public.resumo_tesouraria(uuid, integer)',
    'public.totais_tesouraria(integer)'
  ] loop
    execute format('revoke all on function %s from public, anon, authenticated', f);
    execute format('grant execute on function %s to authenticated', f);
  end loop;
end;
$$;

-- ---------------------------------------------------------------------------
-- Storage: bucket privado de comprovantes
-- ---------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('comprovantes', 'comprovantes', false, 5242880, array['application/pdf', 'image/jpeg', 'image/png'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

-- Ler: tesoureiro ou presidente da UMP do 1º segmento.
create function privado.pode_ler_comprovante(p_nome text)
returns boolean
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_ump text := split_part(p_nome, '/', 1);
begin
  if v_ump !~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
    return false;
  end if;
  return privado.tem_papel(v_ump::uuid, array['tesoureiro_ump', 'presidente_ump']::public.papel[]);
end;
$$;

-- Enviar: tesoureiro da UMP, caminho no formato do código de um lançamento existente, arquivo ainda não registrado.
create function privado.pode_enviar_comprovante(p_nome text)
returns boolean
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_partes text[] := regexp_match(p_nome,
    '^([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})/([0-9]{4})/([0-9]+)(?:-([2-9]|1[0-9]|20))?\.(pdf|jpg|png)$');
begin
  if v_partes is null then
    return false;
  end if;
  if not privado.tem_papel(v_partes[1]::uuid, array['tesoureiro_ump']::public.papel[])
     or not privado.ump_ativa(v_partes[1]::uuid) then
    return false;
  end if;
  return exists (
      select 1 from public.lancamentos l
      where l.ump_id = v_partes[1]::uuid and l.ano = v_partes[2]::integer and l.codigo = v_partes[3]
    )
    and not exists (select 1 from public.comprovantes c where c.path = p_nome);
end;
$$;
revoke all on function privado.pode_ler_comprovante(text) from public;
revoke all on function privado.pode_enviar_comprovante(text) from public;
grant execute on function privado.pode_ler_comprovante(text) to authenticated;
grant execute on function privado.pode_enviar_comprovante(text) to authenticated;

-- Sem update nem delete: arquivo de comprovante não se substitui.
create policy comprovantes_ler on storage.objects for select to authenticated
  using (bucket_id = 'comprovantes' and privado.pode_ler_comprovante(name));
create policy comprovantes_enviar on storage.objects for insert to authenticated
  with check (bucket_id = 'comprovantes' and privado.pode_enviar_comprovante(name));

-- ---------------------------------------------------------------------------
-- Auditoria: histórico financeiro fica com o tesoureiro e o presidente da UMP.
-- ---------------------------------------------------------------------------
drop policy auditoria_ler on public.auditoria;
create policy auditoria_ler on public.auditoria for select to authenticated
  using (
    case
      when tabela = 'socios' then privado.tem_papel(
        coalesce((depois ->> 'ump_id')::uuid, (antes ->> 'ump_id')::uuid),
        array['presidente_ump', 'secretario_ump']::public.papel[])
      when tabela in ('lancamentos', 'comprovantes') then privado.tem_papel(
        coalesce((depois ->> 'ump_id')::uuid, (antes ->> 'ump_id')::uuid),
        array['presidente_ump', 'tesoureiro_ump']::public.papel[])
      when tabela = 'exercicios' then
        privado.tem_papel(
          coalesce((depois ->> 'ump_id')::uuid, (antes ->> 'ump_id')::uuid),
          array['presidente_ump', 'tesoureiro_ump']::public.papel[])
        or (select privado.eh_admin())
      else (select privado.eh_admin())
    end
  );
