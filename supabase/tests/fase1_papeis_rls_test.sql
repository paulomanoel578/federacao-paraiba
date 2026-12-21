-- Fase 1: papéis, RLS e isolamento. Dados 100% fictícios; tudo desfeito no ROLLBACK.
begin;
select plan(40);

-- ---------------------------------------------------------------------------
-- Cenário (como postgres)
-- ---------------------------------------------------------------------------
insert into public.umps (id, nome, cidade, codigo_ibge, status) values
  ('aaaaaaaa-0000-4000-8000-00000000000a', 'UMP Teste A', 'João Pessoa', '2507507', 'ativa'),
  ('bbbbbbbb-0000-4000-8000-00000000000b', 'UMP Teste B', 'Cabedelo', '2503209', 'ativa'),
  ('dddddddd-0000-4000-8000-00000000000d', 'UMP Teste Desativada', 'Santa Rita', '2513703', 'desativada');

insert into auth.users (id, instance_id, aud, role, email, raw_user_meta_data) values
  ('a0000000-0000-4000-8000-000000000000', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'admin@pgtap.test', '{"full_name":"Admin Teste"}'),
  ('a1000000-0000-4000-8000-000000000000', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'sec.a@pgtap.test', '{}'),
  ('a2000000-0000-4000-8000-000000000000', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'tes.b@pgtap.test', '{}'),
  ('a3000000-0000-4000-8000-000000000000', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'pendente@pgtap.test', '{}'),
  ('a4000000-0000-4000-8000-000000000000', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'bloqueado@pgtap.test', '{}'),
  ('a5000000-0000-4000-8000-000000000000', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'vencido@pgtap.test', '{}');

-- 1-3: perfil automático
select is((select status::text from public.perfis where id = 'a3000000-0000-4000-8000-000000000000'), 'pendente',
  'usuário novo vira perfil pendente');
select is((select nome from public.perfis where id = 'a0000000-0000-4000-8000-000000000000'), 'Admin Teste',
  'nome do perfil vem do Auth');
select ok(exists(select 1 from public.auditoria where tabela = 'perfis' and acao = 'insert'
  and registro_id = 'a3000000-0000-4000-8000-000000000000'), 'auditoria registra a criação do perfil');

update public.perfis set status = 'ativo' where id in (
  'a0000000-0000-4000-8000-000000000000', 'a1000000-0000-4000-8000-000000000000',
  'a2000000-0000-4000-8000-000000000000', 'a5000000-0000-4000-8000-000000000000');
update public.perfis set status = 'bloqueado' where id = 'a4000000-0000-4000-8000-000000000000';

insert into public.vinculos (perfil_id, ump_id, papel, inicio, fim) values
  ('a0000000-0000-4000-8000-000000000000', null, 'admin_federacao', '2026-01-01', null),
  ('a1000000-0000-4000-8000-000000000000', 'aaaaaaaa-0000-4000-8000-00000000000a', 'secretario_ump', '2026-01-01', null),
  ('a2000000-0000-4000-8000-000000000000', 'bbbbbbbb-0000-4000-8000-00000000000b', 'tesoureiro_ump', '2026-01-01', null),
  ('a4000000-0000-4000-8000-000000000000', 'aaaaaaaa-0000-4000-8000-00000000000a', 'socio', '2026-01-01', null),
  ('a5000000-0000-4000-8000-000000000000', 'aaaaaaaa-0000-4000-8000-00000000000a', 'socio', '2020-01-01', '2020-12-31');

-- 4-5: restrições do esquema
select throws_ok($$ insert into public.vinculos (perfil_id, ump_id, papel, inicio)
  values ('a1000000-0000-4000-8000-000000000000', 'aaaaaaaa-0000-4000-8000-00000000000a', 'mesa_federacao', '2026-01-01') $$,
  '23514', null, 'papel de federação não aceita UMP');
select throws_ok($$ insert into public.vinculos (perfil_id, ump_id, papel, inicio)
  values ('a1000000-0000-4000-8000-000000000000', null, 'socio', '2026-01-01') $$,
  '23514', null, 'papel de UMP exige UMP');

-- ---------------------------------------------------------------------------
-- Anônimo
-- ---------------------------------------------------------------------------
set local role anon;
set local request.jwt.claims to '{"role":"anon"}';

select throws_ok('select * from public.perfis', '42501', null, 'anônimo não lê perfis');
select throws_ok('select * from public.vinculos', '42501', null, 'anônimo não lê vínculos');
select ok((select count(*) from public.umps) >= 3, 'anônimo lê a lista pública de UMPs');
select throws_ok($$ select public.alocar_usuario('a3000000-0000-4000-8000-000000000000', 'mesa_federacao', null) $$,
  '42501', null, 'anônimo não chama alocar_usuario');
reset role;

-- ---------------------------------------------------------------------------
-- Pendente: não vê nada interno
-- ---------------------------------------------------------------------------
set local role authenticated;
set local request.jwt.claims to '{"sub":"a3000000-0000-4000-8000-000000000000","role":"authenticated"}';

select is((select count(*)::int from public.perfis), 1, 'pendente vê só o próprio perfil');
select is((select count(*)::int from public.vinculos), 0, 'pendente não vê vínculos');
select is((select count(*)::int from public.auditoria), 0, 'pendente não vê auditoria');
select throws_ok($$ update public.perfis set status = 'ativo' where id = 'a3000000-0000-4000-8000-000000000000' $$,
  '42501', null, 'pendente não se ativa por update direto');
select throws_ok($$ select public.alocar_usuario('a3000000-0000-4000-8000-000000000000', 'secretario_ump', 'aaaaaaaa-0000-4000-8000-00000000000a') $$,
  '42501', null, 'pendente não se aloca');
select throws_ok($$ insert into public.vinculos (perfil_id, ump_id, papel, inicio) values
  ('a3000000-0000-4000-8000-000000000000', null, 'admin_federacao', '2026-01-01') $$,
  '42501', null, 'pendente não insere vínculo direto');
select lives_ok($$ select public.aceitar_termo('1') $$, 'pendente aceita o termo');
select is((select termo_versao from public.perfis where id = 'a3000000-0000-4000-8000-000000000000'), '1',
  'versão do termo gravada');
select throws_ok($$ select public.definir_admin_inicial('pendente@pgtap.test') $$,
  '42501', null, 'cliente não chama definir_admin_inicial');
reset role;

-- ---------------------------------------------------------------------------
-- Secretário da UMP A
-- ---------------------------------------------------------------------------
set local role authenticated;
set local request.jwt.claims to '{"sub":"a1000000-0000-4000-8000-000000000000","role":"authenticated"}';

select ok(privado.tem_papel('aaaaaaaa-0000-4000-8000-00000000000a', array['secretario_ump']::public.papel[]),
  'secretário tem papel na UMP A');
select ok(not privado.tem_papel('bbbbbbbb-0000-4000-8000-00000000000b', array['secretario_ump', 'tesoureiro_ump']::public.papel[]),
  'secretário da UMP A não tem papel na UMP B');
select is((select count(*)::int from public.vinculos where perfil_id <> 'a1000000-0000-4000-8000-000000000000'), 0,
  'secretário só vê os próprios vínculos');
select is((select count(*)::int from public.perfis), 1, 'secretário só vê o próprio perfil');
select throws_ok($$ insert into public.umps (nome, cidade, codigo_ibge) values ('UMP Intrusa', 'Cabedelo', '2503209') $$,
  '42501', null, 'secretário não cria UMP');
select is_empty($$ update public.umps set nome = 'Hackeada' where id = 'bbbbbbbb-0000-4000-8000-00000000000b' returning id $$,
  'secretário não altera UMP');
reset role;

-- ---------------------------------------------------------------------------
-- Tesoureiro da UMP B não vê nada da UMP A
-- ---------------------------------------------------------------------------
set local role authenticated;
set local request.jwt.claims to '{"sub":"a2000000-0000-4000-8000-000000000000","role":"authenticated"}';

select is((select count(*)::int from public.vinculos where ump_id = 'aaaaaaaa-0000-4000-8000-00000000000a'), 0,
  'tesoureiro da UMP B não vê vínculos da UMP A');
select ok(not privado.tem_papel('aaaaaaaa-0000-4000-8000-00000000000a', array['tesoureiro_ump']::public.papel[]),
  'tesoureiro da UMP B não tem papel na UMP A');
reset role;

-- ---------------------------------------------------------------------------
-- Vínculo vencido e perfil bloqueado não dão acesso
-- ---------------------------------------------------------------------------
set local role authenticated;
set local request.jwt.claims to '{"sub":"a5000000-0000-4000-8000-000000000000","role":"authenticated"}';
select ok(not privado.tem_papel('aaaaaaaa-0000-4000-8000-00000000000a', array['socio']::public.papel[]),
  'vínculo vencido não dá acesso');
reset role;

set local role authenticated;
set local request.jwt.claims to '{"sub":"a4000000-0000-4000-8000-000000000000","role":"authenticated"}';
select ok(not privado.tem_papel('aaaaaaaa-0000-4000-8000-00000000000a', array['socio']::public.papel[]),
  'perfil bloqueado não tem acesso mesmo com vínculo');
reset role;

-- ---------------------------------------------------------------------------
-- Administrador da federação
-- ---------------------------------------------------------------------------
set local role authenticated;
set local request.jwt.claims to '{"sub":"a0000000-0000-4000-8000-000000000000","role":"authenticated"}';

select ok((select count(*) from public.perfis) >= 6, 'admin vê todos os perfis');
select lives_ok($$ select public.alocar_usuario('a3000000-0000-4000-8000-000000000000', 'secretario_ump', 'aaaaaaaa-0000-4000-8000-00000000000a') $$, 'admin aloca o pendente');
select is((select status::text from public.perfis where id = 'a3000000-0000-4000-8000-000000000000'), 'ativo',
  'alocação ativa o perfil');
select ok(exists(select 1 from public.auditoria where tabela = 'vinculos' and acao = 'insert'
  and criado_por = 'a0000000-0000-4000-8000-000000000000'), 'auditoria registra quem alocou');
select throws_ok($$ select public.alocar_usuario('a3000000-0000-4000-8000-000000000000', 'secretario_ump', 'aaaaaaaa-0000-4000-8000-00000000000a') $$, '23505', null, 'não duplica vínculo no mesmo período');
select throws_ok($$ select public.alocar_usuario('a0000000-0000-4000-8000-000000000000', 'admin_federacao', null) $$,
  '42501', null, 'admin não altera o próprio papel de administrador');
select throws_ok($$ select public.alocar_usuario('a3000000-0000-4000-8000-000000000000', 'socio', 'dddddddd-0000-4000-8000-00000000000d') $$, '22023', null, 'não aloca em UMP desativada');
select lives_ok($$ select public.recusar_usuario('a2000000-0000-4000-8000-000000000000') $$, 'admin bloqueia usuário');
select throws_ok($$ select public.encerrar_vinculo((select id from public.vinculos
  where perfil_id = 'a0000000-0000-4000-8000-000000000000' limit 1)) $$, '42501', null, 'admin não encerra o próprio vínculo de administrador');
reset role;

-- O bloqueado perde o acesso imediatamente.
set local role authenticated;
set local request.jwt.claims to '{"sub":"a2000000-0000-4000-8000-000000000000","role":"authenticated"}';
select ok(not privado.tem_papel('bbbbbbbb-0000-4000-8000-00000000000b', array['tesoureiro_ump']::public.papel[]),
  'usuário recusado perde o papel');
reset role;

-- O antigo pendente, agora alocado, tem papel na UMP A e não na B.
set local role authenticated;
set local request.jwt.claims to '{"sub":"a3000000-0000-4000-8000-000000000000","role":"authenticated"}';
select ok(privado.tem_papel('aaaaaaaa-0000-4000-8000-00000000000a', array['secretario_ump']::public.papel[]),
  'usuário alocado ganha o papel');
reset role;

-- service_role pode definir o admin inicial.
set local role service_role;
select lives_ok($$ select public.definir_admin_inicial('sec.a@pgtap.test') $$, 'service_role define admin inicial');
reset role;

select * from finish();
rollback;
