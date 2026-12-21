-- Papéis acumulados: cargo + sócio, e o administrador dando papéis a si mesmo. Dados fictícios; ROLLBACK no fim.
begin;
select plan(19);

insert into public.umps (id, nome, cidade, codigo_ibge, status) values
  ('aaaaaaaa-0000-4000-8000-00000000000a', 'UMP Teste A', 'João Pessoa', '2507507', 'ativa');
insert into auth.users (id, instance_id, aud, role, email, raw_user_meta_data) values
  ('a0000000-0000-4000-8000-000000000000', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'admin@pgtap.test', '{}'),
  ('a1000000-0000-4000-8000-000000000000', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'pessoa@pgtap.test', '{}'),
  ('a2000000-0000-4000-8000-000000000000', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'outro@pgtap.test', '{}');
update public.perfis set status = 'ativo' where email = 'admin@pgtap.test';
insert into public.vinculos (id, perfil_id, ump_id, papel, inicio, fim) values
  ('c0000000-0000-4000-8000-000000000000', 'a0000000-0000-4000-8000-000000000000', null, 'admin_federacao', '2026-01-01', '2099-12-31');

set local role authenticated;
set local request.jwt.claims to '{"sub":"a0000000-0000-4000-8000-000000000000","role":"authenticated"}';

-- Cargo de UMP com sócio junto
select lives_ok($$ select public.alocar_usuario('a1000000-0000-4000-8000-000000000000', 'presidente_ump', 'aaaaaaaa-0000-4000-8000-00000000000a', '2026-01-01', '2099-12-31', true) $$,
  'aloca presidente que também é sócio');
select results_eq($$ select papel::text, fim from public.vinculos where perfil_id = 'a1000000-0000-4000-8000-000000000000' order by 1 $$,
  $$ values ('presidente_ump', '2099-12-31'::date), ('socio', null::date) $$, 'sócio é criado à parte, sem o fim do cargo');
select lives_ok($$ select public.alocar_usuario('a1000000-0000-4000-8000-000000000000', 'tesoureiro_ump', 'aaaaaaaa-0000-4000-8000-00000000000a', '2026-01-01', null, true) $$,
  'quem já é sócio ganha outro cargo sem erro');
select is((select count(*)::int from public.vinculos where perfil_id = 'a1000000-0000-4000-8000-000000000000' and papel = 'socio'), 1,
  'sócio não é duplicado');
select lives_ok($$ select public.alocar_usuario('a1000000-0000-4000-8000-000000000000', 'mesa_federacao', null, '2026-01-01', null, true) $$,
  'acumula cargo na federação');
select is((select count(*)::int from public.vinculos where perfil_id = 'a1000000-0000-4000-8000-000000000000'), 4,
  'papel de federação não cria sócio');
select lives_ok($$ select public.alocar_usuario('a2000000-0000-4000-8000-000000000000', 'secretario_ump', 'aaaaaaaa-0000-4000-8000-00000000000a') $$,
  'sem pedir, não cria sócio');
select is((select count(*)::int from public.vinculos where perfil_id = 'a2000000-0000-4000-8000-000000000000'), 1, 'só o cargo');

-- Administrador e os próprios papéis
select lives_ok($$ select public.alocar_usuario('a0000000-0000-4000-8000-000000000000', 'presidente_ump', 'aaaaaaaa-0000-4000-8000-00000000000a', '2026-01-01', null, true) $$,
  'admin se aloca em cargo de UMP');
select lives_ok($$ select public.editar_vinculo((select id from public.vinculos where perfil_id = 'a0000000-0000-4000-8000-000000000000' and papel = 'presidente_ump'),
  'secretario_ump', '2026-01-01', 'aaaaaaaa-0000-4000-8000-00000000000a') $$, 'admin edita o próprio cargo de UMP');
select throws_ok($$ select public.editar_vinculo((select id from public.vinculos where perfil_id = 'a0000000-0000-4000-8000-000000000000' and papel = 'secretario_ump'),
  'admin_federacao', '2100-01-01') $$, '42501', 'ninguém altera o próprio papel de administrador', 'não vira administrador de novo por edição');
select lives_ok($$ select public.encerrar_vinculo((select id from public.vinculos where perfil_id = 'a0000000-0000-4000-8000-000000000000' and papel = 'secretario_ump')) $$,
  'admin encerra o próprio cargo de UMP');
select throws_ok($$ select public.alocar_usuario('a0000000-0000-4000-8000-000000000000', 'admin_federacao', null, '2100-01-01') $$,
  '42501', 'ninguém altera o próprio papel de administrador', 'admin não prorroga o próprio mandato');
select throws_ok($$ select public.editar_vinculo('c0000000-0000-4000-8000-000000000000', 'admin_federacao', '2026-01-01') $$,
  '42501', 'ninguém altera o próprio papel de administrador', 'admin não tira o fim do próprio mandato');
select throws_ok($$ select public.encerrar_vinculo('c0000000-0000-4000-8000-000000000000') $$,
  '42501', 'ninguém altera o próprio papel de administrador', 'admin não se tranca para fora');
select ok(exists(select 1 from public.auditoria where tabela = 'vinculos' and acao = 'insert' and depois ->> 'papel' = 'presidente_ump'
  and depois ->> 'perfil_id' = criado_por::text), 'auditoria mostra que o admin se alocou');
reset role;

-- Quem não é admin continua sem poder nada
set local role authenticated;
set local request.jwt.claims to '{"sub":"a1000000-0000-4000-8000-000000000000","role":"authenticated"}';
select throws_ok($$ select public.alocar_usuario('a1000000-0000-4000-8000-000000000000', 'secretario_ump', 'aaaaaaaa-0000-4000-8000-00000000000a') $$,
  '42501', 'acesso negado', 'presidente não se dá outro papel');
select throws_ok($$ select public.encerrar_vinculo((select id from public.vinculos where papel = 'socio' limit 1)) $$,
  '42501', 'acesso negado', 'presidente não encerra o próprio papel');
reset role;
set local role anon;
select throws_ok($$ select public.alocar_usuario('a1000000-0000-4000-8000-000000000000', 'socio', 'aaaaaaaa-0000-4000-8000-00000000000a', null, null, true) $$,
  '42501', null, 'anônimo não aloca');
reset role;

select * from finish();
rollback;
