-- Editar vínculo sem encerrar. Dados 100% fictícios; tudo desfeito no ROLLBACK.
begin;
select plan(20);

insert into public.umps (id, nome, cidade, codigo_ibge, status) values
  ('aaaaaaaa-0000-4000-8000-00000000000a', 'UMP Teste A', 'João Pessoa', '2507507', 'ativa'),
  ('bbbbbbbb-0000-4000-8000-00000000000b', 'UMP Teste B', 'Cabedelo', '2503209', 'ativa'),
  ('dddddddd-0000-4000-8000-00000000000d', 'UMP Teste Desativada', 'Santa Rita', '2513703', 'desativada');

insert into auth.users (id, instance_id, aud, role, email, raw_user_meta_data) values
  ('a0000000-0000-4000-8000-000000000000', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'admin@pgtap.test', '{}'),
  ('a1000000-0000-4000-8000-000000000000', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'pessoa@pgtap.test', '{}');
update public.perfis set status = 'ativo' where email in ('admin@pgtap.test', 'pessoa@pgtap.test');

insert into public.vinculos (id, perfil_id, ump_id, papel, inicio, fim, encerrado_em) values
  ('c0000000-0000-4000-8000-000000000000', 'a0000000-0000-4000-8000-000000000000', null, 'admin_federacao', '2026-01-01', null, null),
  ('c1000000-0000-4000-8000-000000000000', 'a1000000-0000-4000-8000-000000000000', 'aaaaaaaa-0000-4000-8000-00000000000a', 'secretario_ump', '2026-01-01', null, null),
  ('c2000000-0000-4000-8000-000000000000', 'a1000000-0000-4000-8000-000000000000', 'aaaaaaaa-0000-4000-8000-00000000000a', 'socio', '2026-01-01', null, null),
  ('c3000000-0000-4000-8000-000000000000', 'a1000000-0000-4000-8000-000000000000', 'aaaaaaaa-0000-4000-8000-00000000000a', 'presidente_ump', '2026-01-01', null, now()),
  ('c4000000-0000-4000-8000-000000000000', 'a1000000-0000-4000-8000-000000000000', 'dddddddd-0000-4000-8000-00000000000d', 'socio', '2026-01-01', null, null);

-- Quem não é admin não edita
set local role anon;
set local request.jwt.claims to '{"role":"anon"}';
select throws_ok($$ select public.editar_vinculo('c1000000-0000-4000-8000-000000000000', 'mesa_federacao', '2026-01-01') $$,
  '42501', null, 'anônimo não edita vínculo');
reset role;
set local role authenticated;
set local request.jwt.claims to '{"sub":"a1000000-0000-4000-8000-000000000000","role":"authenticated"}';
select throws_ok($$ select public.editar_vinculo('c1000000-0000-4000-8000-000000000000', 'admin_federacao', '2026-01-01') $$,
  '42501', 'acesso negado', 'usuário comum não se promove');
reset role;

-- Admin
set local role authenticated;
set local request.jwt.claims to '{"sub":"a0000000-0000-4000-8000-000000000000","role":"authenticated"}';
select throws_ok($$ select public.editar_vinculo('c0000000-0000-4000-8000-000000000000', 'mesa_federacao', '2026-01-01') $$,
  '42501', 'ninguém altera o próprio papel de administrador', 'admin não edita o próprio vínculo de administrador');
select throws_ok($$ select public.editar_vinculo('c9000000-0000-4000-8000-000000000000', 'mesa_federacao', '2026-01-01') $$,
  'P0002', null, 'vínculo inexistente');
select throws_ok($$ select public.editar_vinculo('c3000000-0000-4000-8000-000000000000', 'mesa_federacao', '2026-01-01') $$,
  '22023', null, 'vínculo encerrado não se edita');
select throws_ok($$ select public.editar_vinculo('c1000000-0000-4000-8000-000000000000', 'secretario_ump', '2026-01-01', 'dddddddd-0000-4000-8000-00000000000d') $$,
  '22023', null, 'não move para UMP desativada');
select throws_ok($$ select public.editar_vinculo('c1000000-0000-4000-8000-000000000000', 'socio', '2026-01-01', 'aaaaaaaa-0000-4000-8000-00000000000a') $$,
  '23505', null, 'não duplica papel no mesmo período');
select throws_ok($$ select public.editar_vinculo('c1000000-0000-4000-8000-000000000000', 'mesa_federacao', '2026-01-01', 'aaaaaaaa-0000-4000-8000-00000000000a') $$,
  '23514', null, 'papel de federação não aceita UMP');
select throws_ok($$ select public.editar_vinculo('c1000000-0000-4000-8000-000000000000', 'tesoureiro_ump', '2026-01-01') $$,
  '23514', null, 'papel de UMP exige UMP');
select throws_ok($$ select public.editar_vinculo('c1000000-0000-4000-8000-000000000000', 'secretario_ump', '2026-01-01', 'aaaaaaaa-0000-4000-8000-00000000000a', '2025-12-31') $$,
  '23514', null, 'fim antes do início é recusado');
select lives_ok($$ select public.editar_vinculo('c1000000-0000-4000-8000-000000000000', 'secretario_ump', '2026-01-01', 'aaaaaaaa-0000-4000-8000-00000000000a') $$,
  'salvar sem mudar nada funciona');
select lives_ok($$ select public.editar_vinculo('c4000000-0000-4000-8000-000000000000', 'socio', '2026-01-01', 'dddddddd-0000-4000-8000-00000000000d', '2099-12-31') $$,
  'mantém a UMP atual mesmo desativada');
select lives_ok($$ select public.editar_vinculo('c1000000-0000-4000-8000-000000000000', 'tesoureiro_ump', '2026-02-01', 'bbbbbbbb-0000-4000-8000-00000000000b', '2099-12-31') $$,
  'admin troca papel, UMP e período');
select results_eq($$ select papel::text, ump_id, inicio, fim, encerrado_em from public.vinculos where id = 'c1000000-0000-4000-8000-000000000000' $$,
  $$ values ('tesoureiro_ump', 'bbbbbbbb-0000-4000-8000-00000000000b'::uuid, '2026-02-01'::date, '2099-12-31'::date, null::timestamptz) $$,
  'a mesma linha foi alterada, sem encerrar');
select ok(exists(select 1 from public.auditoria where registro_id = 'c1000000-0000-4000-8000-000000000000' and acao = 'update'
  and antes ->> 'papel' = 'secretario_ump' and depois ->> 'papel' = 'tesoureiro_ump'
  and criado_por = 'a0000000-0000-4000-8000-000000000000'), 'auditoria guarda antes, depois e quem editou');
reset role;

-- O acesso muda na hora
set local role authenticated;
set local request.jwt.claims to '{"sub":"a1000000-0000-4000-8000-000000000000","role":"authenticated"}';
select ok(not privado.tem_papel('aaaaaaaa-0000-4000-8000-00000000000a', array['secretario_ump']::public.papel[]),
  'perde o papel antigo na UMP A');
select ok(privado.tem_papel('bbbbbbbb-0000-4000-8000-00000000000b', array['tesoureiro_ump']::public.papel[]),
  'ganha o papel novo na UMP B');
reset role;

set local role authenticated;
set local request.jwt.claims to '{"sub":"a0000000-0000-4000-8000-000000000000","role":"authenticated"}';
select lives_ok($$ select public.editar_vinculo('c1000000-0000-4000-8000-000000000000', 'mesa_federacao', '2026-02-01') $$,
  'papel de UMP vira papel de federação');
select is((select fim from public.vinculos where id = 'c1000000-0000-4000-8000-000000000000'), null, 'fim pode ser limpo');
select throws_ok($$ update public.vinculos set papel = 'socio' where id = 'c1000000-0000-4000-8000-000000000000' $$,
  '42501', null, 'update direto continua proibido');
reset role;

select * from finish();
rollback;
