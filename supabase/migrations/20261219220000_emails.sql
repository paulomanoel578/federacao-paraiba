-- Fase 8: e-mails automáticos.
-- Fila (email_outbox) alimentada por gatilhos do banco; a Edge Function `enviar-emails` reserva, envia pelo provedor
-- (Apps Script no Gmail da federação) e conclui. Cada aviso tem uma chave única: o mesmo gatilho nunca enfileira duas
-- vezes. Dados mínimos: nada de sócios nem anexos, só o aviso e o link. O agendamento usa pg_cron; a URL da função e o
-- segredo ficam no Vault (nunca nas migrations): sem eles, o agendamento não faz nada.

create extension if not exists pg_cron;
create extension if not exists pg_net;

create type public.status_email as enum ('pendente', 'enviando', 'enviado', 'falhou');
create type public.modelo_email as enum (
  'usuario_pendente', 'usuario_alocado', 'usuario_recusado',
  'envio_novo', 'envio_respondido',
  'repasse_registrado', 'repasse_confirmado', 'per_capita_prazo'
);

create table public.email_outbox (
  id uuid primary key default gen_random_uuid(),
  chave text not null unique,
  destinatario text not null check (destinatario ~ '^[^@\s]+@[^@\s]+$'),
  modelo public.modelo_email not null,
  dados jsonb not null default '{}',
  status public.status_email not null default 'pendente',
  tentativas smallint not null default 0,
  proxima_tentativa timestamptz not null default now(),
  reservado_em timestamptz,
  ultimo_erro text,
  enviado_em timestamptz,
  criado_em timestamptz not null default now()
);
create index email_outbox_fila_idx on public.email_outbox (proxima_tentativa) where status = 'pendente';
comment on table public.email_outbox is 'Fila de e-mails. Escrita só por gatilhos e pelas RPCs da Edge Function.';

alter table public.email_outbox enable row level security;
revoke all on public.email_outbox from anon, authenticated;
grant select (id, destinatario, modelo, status, tentativas, proxima_tentativa, ultimo_erro, enviado_em, criado_em)
  on public.email_outbox to authenticated;
create policy email_outbox_admin_ler on public.email_outbox for select to authenticated
  using ((select privado.eh_admin()));

-- ---------------------------------------------------------------------------
-- Enfileirar e destinatários
-- ---------------------------------------------------------------------------
create function privado.enfileirar_email(p_chave text, p_destinatario text, p_modelo public.modelo_email, p_dados jsonb)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if p_destinatario is null or p_destinatario !~ '^[^@\s]+@[^@\s]+$' then
    return;
  end if;
  insert into public.email_outbox (chave, destinatario, modelo, dados)
  values (p_chave, lower(p_destinatario), p_modelo, coalesce(p_dados, '{}'))
  on conflict (chave) do nothing;
end;
$$;

-- Perfis ativos com vínculo vigente em um dos papéis (p_ump null = federação).
create function privado.destinatarios(p_ump uuid, p_papeis public.papel[])
returns table (perfil_id uuid, email text)
language sql
stable
security definer
set search_path = ''
as $$
  select distinct p.id, p.email
  from public.vinculos v
  join public.perfis p on p.id = v.perfil_id
  where p.status = 'ativo'
    and v.ump_id is not distinct from p_ump
    and v.papel = any (p_papeis)
    and v.encerrado_em is null
    and v.inicio <= privado.hoje()
    and (v.fim is null or v.fim >= privado.hoje())
    and p.email <> ''
$$;

revoke all on function privado.enfileirar_email(text, text, public.modelo_email, jsonb) from public;
revoke all on function privado.destinatarios(uuid, public.papel[]) from public;

-- ---------------------------------------------------------------------------
-- Gatilhos
-- ---------------------------------------------------------------------------
-- Novo usuário pendente -> admins. Alocado / recusado -> o próprio usuário.
create function privado.emails_perfis()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  d record;
begin
  if tg_op = 'INSERT' and new.status = 'pendente' then
    for d in select * from privado.destinatarios(null, array['admin_federacao']::public.papel[]) loop
      perform privado.enfileirar_email('usuario_pendente:' || new.id || ':' || d.perfil_id, d.email, 'usuario_pendente',
        jsonb_build_object('nome', nullif(new.nome, '')));
    end loop;
  elsif tg_op = 'UPDATE' and old.status = 'pendente' and new.status = 'ativo' then
    perform privado.enfileirar_email('usuario_alocado:' || new.id, new.email, 'usuario_alocado', '{}');
  elsif tg_op = 'UPDATE' and old.status = 'pendente' and new.status = 'bloqueado' then
    perform privado.enfileirar_email('usuario_recusado:' || new.id, new.email, 'usuario_recusado', '{}');
  end if;
  return null;
end;
$$;
create trigger emails_perfis after insert or update of status on public.perfis
  for each row execute function privado.emails_perfis();

-- Envio feito -> admin e mesa. Recebido / devolvido -> quem enviou.
create function privado.emails_envios()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  d record;
  v_ump text;
  v_email text;
begin
  select nome into v_ump from public.umps where id = new.ump_id;
  if tg_op = 'INSERT' then
    for d in select * from privado.destinatarios(null, array['admin_federacao', 'mesa_federacao']::public.papel[]) loop
      perform privado.enfileirar_email('envio_novo:' || new.id || ':' || d.perfil_id, d.email, 'envio_novo',
        jsonb_build_object('ump', v_ump, 'tipo', new.tipo, 'titulo', new.titulo));
    end loop;
  elsif old.status = 'enviado' and new.status in ('recebido', 'devolvido') then
    select email into v_email from public.perfis where id = new.criado_por and status = 'ativo';
    perform privado.enfileirar_email('envio_respondido:' || new.id, v_email, 'envio_respondido',
      jsonb_build_object('ump', v_ump, 'titulo', new.titulo, 'status', new.status));
  end if;
  return null;
end;
$$;
create trigger emails_envios after insert or update of status on public.envios
  for each row execute function privado.emails_envios();

-- Repasse registrado -> tesoureiro da federação. Confirmado -> tesoureiro da UMP.
-- A chave leva o lançamento: estornado e registrado de novo gera novo aviso.
create function privado.emails_repasses()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  d record;
  v_ump text;
begin
  select nome into v_ump from public.umps where id = new.ump_id;
  if old.status is distinct from 'registrado' and new.status = 'registrado' then
    for d in select * from privado.destinatarios(null, array['tesoureiro_federacao']::public.papel[]) loop
      perform privado.enfileirar_email('repasse_registrado:' || new.id || ':' || new.lancamento_id || ':' || d.perfil_id,
        d.email, 'repasse_registrado', jsonb_build_object('ump', v_ump, 'ano', new.ano));
    end loop;
  elsif old.status is distinct from 'confirmado' and new.status = 'confirmado' and new.lancamento_id is not null then
    for d in select * from privado.destinatarios(new.ump_id, array['tesoureiro_ump']::public.papel[]) loop
      perform privado.enfileirar_email('repasse_confirmado:' || new.id || ':' || d.perfil_id, d.email, 'repasse_confirmado',
        jsonb_build_object('ump', v_ump, 'ano', new.ano));
    end loop;
  end if;
  return null;
end;
$$;
create trigger emails_repasses after update of status on public.repasses
  for each row execute function privado.emails_repasses();

revoke all on function privado.emails_perfis() from public;
revoke all on function privado.emails_envios() from public;
revoke all on function privado.emails_repasses() from public;

-- Lembretes do per capita: marco de 15 dias (faltando 4 a 15) e de 3 dias (faltando 0 a 3), uma vez cada.
-- Rodar uma vez por dia; se um dia falhar, o marco sai no dia seguinte (a chave impede repetir).
create function privado.lembrar_per_capita()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  r record;
  d record;
  v_marco integer;
  v_total integer := 0;
begin
  for r in
    select rp.ump_id, rp.ano, pc.prazo, u.nome as ump, (pc.prazo - privado.hoje()) as faltam
    from public.repasses rp
    join public.per_capita pc on pc.ano = rp.ano
    join public.umps u on u.id = rp.ump_id
    where rp.status = 'pendente' and u.status = 'ativa' and pc.congelado_em is not null
      and pc.prazo - privado.hoje() between 0 and 15
  loop
    v_marco := case when r.faltam <= 3 then 3 else 15 end;
    for d in select * from privado.destinatarios(r.ump_id, array['tesoureiro_ump', 'presidente_ump']::public.papel[]) loop
      perform privado.enfileirar_email(
        'per_capita_prazo:' || r.ano || ':' || r.ump_id || ':' || v_marco || ':' || d.perfil_id, d.email, 'per_capita_prazo',
        jsonb_build_object('ump', r.ump, 'ano', r.ano, 'prazo', r.prazo, 'dias', r.faltam));
      v_total := v_total + 1;
    end loop;
  end loop;
  return v_total;
end;
$$;
revoke all on function privado.lembrar_per_capita() from public;

-- ---------------------------------------------------------------------------
-- RPCs da Edge Function (somente service_role)
-- ---------------------------------------------------------------------------
create function public.reservar_emails(p_limite integer default 20)
returns table (id uuid, destinatario text, modelo public.modelo_email, dados jsonb, tentativas smallint)
language plpgsql
security definer
set search_path = ''
as $$
#variable_conflict use_column
begin
  -- Reserva presa há mais de 15 minutos (função caiu no meio) volta para a fila.
  update public.email_outbox e set status = 'pendente', reservado_em = null
   where e.status = 'enviando' and e.reservado_em < now() - interval '15 minutes';

  return query
  update public.email_outbox e
     set status = 'enviando', reservado_em = now(), tentativas = e.tentativas + 1
   where e.id in (
     select f.id from public.email_outbox f
      where f.status = 'pendente' and f.proxima_tentativa <= now()
      order by f.proxima_tentativa
      limit least(greatest(p_limite, 1), 100)
      for update skip locked)
  returning e.id, e.destinatario, e.modelo, e.dados, e.tentativas;
end;
$$;

-- p_resultado: enviado | erro (nova tentativa com espera crescente; na 5ª, falhou) | limite (cota diária do provedor:
-- volta para a fila às 8h do dia seguinte em Fortaleza, sem contar tentativa).
create function public.concluir_email(p_id uuid, p_resultado text, p_erro text default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if p_resultado = 'enviado' then
    update public.email_outbox set status = 'enviado', enviado_em = now(), ultimo_erro = null, reservado_em = null
     where id = p_id and status = 'enviando';
  elsif p_resultado = 'limite' then
    update public.email_outbox
       set status = 'pendente', reservado_em = null, tentativas = greatest(tentativas - 1, 0),
           ultimo_erro = 'Cota diária do provedor atingida',
           proxima_tentativa = ((privado.hoje() + 1)::timestamp + interval '8 hours') at time zone 'America/Fortaleza'
     where id = p_id and status = 'enviando';
  elsif p_resultado = 'erro' then
    update public.email_outbox
       set status = case when tentativas >= 5 then 'falhou'::public.status_email else 'pendente' end,
           reservado_em = null, ultimo_erro = left(coalesce(p_erro, 'Erro desconhecido'), 500),
           proxima_tentativa = now() + interval '5 minutes' * power(2, tentativas - 1)
     where id = p_id and status = 'enviando';
  else
    raise exception 'Resultado inválido' using errcode = '22023';
  end if;
end;
$$;

revoke all on function public.reservar_emails(integer) from public, anon, authenticated;
revoke all on function public.concluir_email(uuid, text, text) from public, anon, authenticated;
grant execute on function public.reservar_emails(integer) to service_role;
grant execute on function public.concluir_email(uuid, text, text) to service_role;

-- Admin: devolver à fila um e-mail que falhou.
create function public.reenviar_email(p_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not privado.eh_admin() then
    raise exception 'Somente o admin' using errcode = '42501';
  end if;
  update public.email_outbox set status = 'pendente', tentativas = 0, proxima_tentativa = now()
   where id = p_id and status = 'falhou';
  if not found then
    raise exception 'Só se reenvia e-mail que falhou' using errcode = '55000';
  end if;
end;
$$;
revoke all on function public.reenviar_email(uuid) from public, anon, authenticated;
grant execute on function public.reenviar_email(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- Agendamento
-- ---------------------------------------------------------------------------
-- Aciona a Edge Function se houver e-mail na fila. URL e segredo vêm do Vault:
--   select vault.create_secret('<url da função>', 'emails_url_funcao');
--   select vault.create_secret('<segredo>', 'emails_segredo');
create function privado.acionar_envio_emails()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_url text;
  v_segredo text;
begin
  if not exists (select 1 from public.email_outbox where status = 'pendente' and proxima_tentativa <= now()) then
    return;
  end if;
  select decrypted_secret into v_url from vault.decrypted_secrets where name = 'emails_url_funcao';
  select decrypted_secret into v_segredo from vault.decrypted_secrets where name = 'emails_segredo';
  if v_url is null or v_segredo is null then
    return;
  end if;
  perform net.http_post(
    url := v_url,
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-segredo', v_segredo),
    body := '{}'::jsonb,
    timeout_milliseconds := 30000);
end;
$$;
revoke all on function privado.acionar_envio_emails() from public;

select cron.schedule('emails-enviar', '*/5 * * * *', 'select privado.acionar_envio_emails()');
-- 11h UTC = 8h em Fortaleza.
select cron.schedule('emails-lembretes-per-capita', '0 11 * * *', 'select privado.lembrar_per_capita()');
