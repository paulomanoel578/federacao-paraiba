-- Vice-presidente e 2º secretário da UMP: mesmas permissões do presidente e do secretário. Dados fictícios; ROLLBACK no fim.
begin;
select plan(18);

insert into public.umps (id, nome, cidade, codigo_ibge, status) values
  ('aaaaaaaa-0000-4000-8000-00000000000a', 'UMP Teste A', 'João Pessoa', '2507507', 'ativa'),
  ('bbbbbbbb-0000-4000-8000-00000000000b', 'UMP Teste B', 'Cabedelo', '2503209', 'ativa');
insert into auth.users (id, instance_id, aud, role, email, raw_user_meta_data) values
  ('a0000000-0000-4000-8000-000000000000', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'admin@pgtap.test', '{}'),
  ('a1000000-0000-4000-8000-000000000000', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'vice@pgtap.test', '{}'),
  ('a2000000-0000-4000-8000-000000000000', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'segundo@pgtap.test', '{}');
update public.perfis set status = 'ativo' where email = 'admin@pgtap.test';
insert into public.vinculos (perfil_id, ump_id, papel, inicio) values
  ('a0000000-0000-4000-8000-000000000000', null, 'admin_federacao', '2026-01-01');
insert into public.socios (ump_id, nome, data_nascimento, admitido_em) values
  ('aaaaaaaa-0000-4000-8000-00000000000a', 'Sócio Fictício A', '2000-01-01', '2026-01-01'),
  ('bbbbbbbb-0000-4000-8000-00000000000b', 'Sócio Fictício B', '2000-01-01', '2026-01-01');

set local role authenticated;
set local request.jwt.claims to '{"sub":"a0000000-0000-4000-8000-000000000000","role":"authenticated"}';
select lives_ok($$ select public.alocar_usuario('a1000000-0000-4000-8000-000000000000', 'vice_presidente_ump', 'aaaaaaaa-0000-4000-8000-00000000000a', '2026-01-01') $$,
  'admin aloca vice-presidente');
select lives_ok($$ select public.alocar_usuario('a2000000-0000-4000-8000-000000000000', 'segundo_secretario_ump', 'aaaaaaaa-0000-4000-8000-00000000000a', '2026-01-01') $$,
  'admin aloca 2º secretário');
select throws_ok($$ select public.alocar_usuario('a1000000-0000-4000-8000-000000000000', 'vice_presidente_ump') $$,
  '23514', null, 'vice-presidente exige UMP');
reset role;

-- Vice-presidente = presidente: vê sócios e finanças, não edita sócios
set local role authenticated;
set local request.jwt.claims to '{"sub":"a1000000-0000-4000-8000-000000000000","role":"authenticated"}';
select ok(privado.tem_papel('aaaaaaaa-0000-4000-8000-00000000000a', array['presidente_ump']::public.papel[]), 'vice passa onde o presidente passa');
select ok(not privado.tem_papel('aaaaaaaa-0000-4000-8000-00000000000a', array['secretario_ump', 'tesoureiro_ump', 'socio']::public.papel[]),
  'vice não ganha os outros papéis');
select ok(not privado.tem_papel('bbbbbbbb-0000-4000-8000-00000000000b', enum_range(null::public.papel)), 'vice não tem papel na UMP B');
select results_eq($$ select nome from public.socios $$, $$ values ('Sócio Fictício A') $$, 'vice lê só os sócios da própria UMP');
select throws_ok($$ insert into public.socios (ump_id, nome, data_nascimento, admitido_em) values ('aaaaaaaa-0000-4000-8000-00000000000a', 'X', '2000-01-01', '2026-01-01') $$,
  '42501', null, 'vice, como o presidente, não cadastra sócio');
select lives_ok($$ insert into public.programacoes (ump_id, titulo, inicio) values ('aaaaaaaa-0000-4000-8000-00000000000a', 'Programação fictícia', now()) $$,
  'vice cria programação da UMP');
select throws_ok($$ select public.alocar_usuario('a1000000-0000-4000-8000-000000000000', 'socio', 'aaaaaaaa-0000-4000-8000-00000000000a') $$,
  '42501', 'acesso negado', 'vice não atribui papéis');
reset role;

-- 2º secretário = secretário: gerencia sócios, não vê finanças
set local role authenticated;
set local request.jwt.claims to '{"sub":"a2000000-0000-4000-8000-000000000000","role":"authenticated"}';
select ok(privado.tem_papel('aaaaaaaa-0000-4000-8000-00000000000a', array['secretario_ump']::public.papel[]), '2º secretário passa onde o secretário passa');
select ok(not privado.tem_papel('aaaaaaaa-0000-4000-8000-00000000000a', array['presidente_ump', 'tesoureiro_ump', 'socio']::public.papel[]),
  '2º secretário não ganha os outros papéis (nem finanças)');
select lives_ok($$ insert into public.socios (ump_id, nome, data_nascimento, admitido_em) values ('aaaaaaaa-0000-4000-8000-00000000000a', 'Sócio Novo', '2000-01-01', '2026-01-01') $$,
  '2º secretário cadastra sócio');
select throws_ok($$ insert into public.socios (ump_id, nome, data_nascimento, admitido_em) values ('bbbbbbbb-0000-4000-8000-00000000000b', 'X', '2000-01-01', '2026-01-01') $$,
  '42501', null, '2º secretário não cadastra na UMP B');
select is((select count(*)::int from public.socios), 2, '2º secretário lê só a própria UMP');
reset role;

-- Avisos por e-mail seguem a mesma equivalência
select results_eq($$ select email from privado.destinatarios('aaaaaaaa-0000-4000-8000-00000000000a', array['tesoureiro_ump', 'presidente_ump']::public.papel[]) $$,
  $$ values ('vice@pgtap.test') $$, 'vice recebe os avisos do presidente');

-- Mandato encerrado perde o acesso
update public.vinculos set encerrado_em = now() where papel in ('vice_presidente_ump', 'segundo_secretario_ump');
set local role authenticated;
set local request.jwt.claims to '{"sub":"a1000000-0000-4000-8000-000000000000","role":"authenticated"}';
select is_empty($$ select id from public.socios $$, 'vice encerrado não lê mais nada');
set local request.jwt.claims to '{"sub":"a2000000-0000-4000-8000-000000000000","role":"authenticated"}';
select is_empty($$ select id from public.socios $$, '2º secretário encerrado não lê mais nada');
reset role;

select * from finish();
rollback;
