-- Fase 9: textos e contatos do site público, editáveis pelo admin (uma única linha).
create table public.config_site (
  id uuid primary key default gen_random_uuid(),
  unica boolean not null default true unique check (unica),
  sobre text not null check (char_length(btrim(sobre)) between 20 and 4000),
  email_contato text check (email_contato ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' and char_length(email_contato) <= 120),
  instagram text check (instagram ~ '^[A-Za-z0-9._]{1,30}$'),
  atualizado_em timestamptz not null default now(),
  atualizado_por uuid references public.perfis (id) on delete set null
);
comment on table public.config_site is 'Texto "Sobre", e-mail e Instagram do site público. Linha única; só o admin altera.';

insert into public.config_site (sobre, email_contato) values (
  'A Federação Paraíba de Mocidades reúne as Uniões de Mocidade Presbiteriana (UMPs) das igrejas da região, '
  || 'promovendo a comunhão, o estudo da Palavra e o trabalho conjunto entre os jovens.',
  'federacaoparaibaump@gmail.com'
);

create function privado.carimbar_config_site()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.id := old.id;
  new.unica := true;
  new.sobre := btrim(new.sobre);
  new.email_contato := nullif(lower(btrim(new.email_contato)), '');
  new.instagram := nullif(btrim(ltrim(new.instagram, '@')), '');
  new.atualizado_em := now();
  new.atualizado_por := (select auth.uid());
  return new;
end;
$$;
revoke all on function privado.carimbar_config_site() from public;
create trigger config_site_carimbo before update on public.config_site
  for each row execute function privado.carimbar_config_site();
create trigger config_site_auditoria after update on public.config_site
  for each row execute function privado.auditar();

alter table public.config_site enable row level security;
revoke all on public.config_site from anon, authenticated;
grant select (id, sobre, email_contato, instagram, atualizado_em) on public.config_site to anon, authenticated;
grant update (sobre, email_contato, instagram) on public.config_site to authenticated;
create policy config_site_ler on public.config_site for select to anon, authenticated using (true);
create policy config_site_alterar on public.config_site for update to authenticated
  using ((select privado.eh_admin())) with check ((select privado.eh_admin()));
