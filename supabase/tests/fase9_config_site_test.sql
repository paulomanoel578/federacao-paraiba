-- Fase 9: config do site. Todos leem; só o admin altera; nada se insere nem apaga.
begin;
select plan(9);

insert into auth.users (id, instance_id, aud, role, email) values
  ('a0000000-0000-4000-8000-000000000000', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'admin@pgtap.test'),
  ('a6000000-0000-4000-8000-000000000000', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'mesa@pgtap.test');
update public.perfis set status = 'ativo' where email like '%@pgtap.test';
insert into public.vinculos (perfil_id, ump_id, papel, inicio) values
  ('a0000000-0000-4000-8000-000000000000', null, 'admin_federacao', '2026-01-01'),
  ('a6000000-0000-4000-8000-000000000000', null, 'mesa_federacao', '2026-01-01');

set local role anon;
set local request.jwt.claims to '{"role":"anon"}';
select is((select count(*)::int from public.config_site), 1, 'anônimo lê a config do site');
select throws_ok($$ select atualizado_por from public.config_site $$, '42501', null, 'quem alterou não é público');
reset role;

set local role authenticated;
set local request.jwt.claims to '{"sub":"a6000000-0000-4000-8000-000000000000","role":"authenticated"}';
update public.config_site set sobre = 'Texto alterado pela mesa, que não pode.';
select isnt((select sobre from public.config_site), 'Texto alterado pela mesa, que não pode.', 'mesa não altera');
reset role;

set local role authenticated;
set local request.jwt.claims to '{"sub":"a0000000-0000-4000-8000-000000000000","role":"authenticated"}';
select lives_ok($$ update public.config_site set sobre = '  Texto institucional fictício de teste.  ',
  email_contato = ' Contato@Exemplo.Test ', instagram = '@federacao.ficticia' $$, 'admin altera');
select is((select sobre || '|' || email_contato || '|' || instagram from public.config_site),
  'Texto institucional fictício de teste.|contato@exemplo.test|federacao.ficticia', 'normaliza texto, e-mail e Instagram');
select throws_ok($$ update public.config_site set email_contato = 'sem-arroba' $$, '23514', null, 'e-mail inválido recusado');
select throws_ok($$ update public.config_site set sobre = 'curto' $$, '23514', null, 'texto curto recusado');
select throws_ok($$ insert into public.config_site (sobre) values ('Outra linha de configuração do site.') $$,
  '42501', null, 'não se cria outra linha');
select throws_ok($$ delete from public.config_site $$, '42501', null, 'não se apaga a config');
reset role;

select * from finish();
rollback;
