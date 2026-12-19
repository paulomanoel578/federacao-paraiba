-- Fase 6: programações. Visibilidade (pública/interna), quem edita, UMP desativada, apagar só no mesmo dia,
-- imagens no bucket privado e ligação de sócio à conta pelo secretário.
begin;
select plan(42);

insert into public.umps (id, nome, cidade, codigo_ibge, status) values
  ('aaaaaaaa-0000-4000-8000-00000000000a', 'UMP Teste A', 'João Pessoa', '2507507', 'ativa'),
  ('bbbbbbbb-0000-4000-8000-00000000000b', 'UMP Teste B', 'Cabedelo', '2503209', 'ativa');

insert into auth.users (id, instance_id, aud, role, email) values
  ('a0000000-0000-4000-8000-000000000000', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'admin@pgtap.test'),
  ('a1000000-0000-4000-8000-000000000000', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'tes.a@pgtap.test'),
  ('a2000000-0000-4000-8000-000000000000', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'pres.a@pgtap.test'),
  ('a3000000-0000-4000-8000-000000000000', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'sec.a@pgtap.test'),
  ('a4000000-0000-4000-8000-000000000000', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'socio.a@pgtap.test'),
  ('a5000000-0000-4000-8000-000000000000', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'sec.b@pgtap.test'),
  ('a6000000-0000-4000-8000-000000000000', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'mesa@pgtap.test'),
  ('a7000000-0000-4000-8000-000000000000', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'pendente@pgtap.test');
update public.perfis set status = 'ativo' where email like '%@pgtap.test' and email <> 'pendente@pgtap.test';
insert into public.vinculos (perfil_id, ump_id, papel, inicio) values
  ('a0000000-0000-4000-8000-000000000000', null, 'admin_federacao', '2026-01-01'),
  ('a1000000-0000-4000-8000-000000000000', 'aaaaaaaa-0000-4000-8000-00000000000a', 'tesoureiro_ump', '2026-01-01'),
  ('a2000000-0000-4000-8000-000000000000', 'aaaaaaaa-0000-4000-8000-00000000000a', 'presidente_ump', '2026-01-01'),
  ('a3000000-0000-4000-8000-000000000000', 'aaaaaaaa-0000-4000-8000-00000000000a', 'secretario_ump', '2026-01-01'),
  ('a4000000-0000-4000-8000-000000000000', 'aaaaaaaa-0000-4000-8000-00000000000a', 'socio', '2026-01-01'),
  ('a5000000-0000-4000-8000-000000000000', 'bbbbbbbb-0000-4000-8000-00000000000b', 'secretario_ump', '2026-01-01'),
  ('a6000000-0000-4000-8000-000000000000', null, 'mesa_federacao', '2026-01-01');
insert into public.socios (id, ump_id, nome, data_nascimento, admitido_em) values
  ('51000000-0000-4000-8000-00000000000a', 'aaaaaaaa-0000-4000-8000-00000000000a', 'Sócio Um Fictício', '2000-01-01', '2020-01-01'),
  ('52000000-0000-4000-8000-00000000000a', 'aaaaaaaa-0000-4000-8000-00000000000a', 'Sócio Dois Fictício', '2000-02-02', '2020-01-01');

-- Programações fixas (ids conhecidos)
--   p1 interna da UMP A, p2 pública da UMP A, p3 interna da UMP B, p4 interna da federação
set local role authenticated;
set local request.jwt.claims to '{"sub":"a3000000-0000-4000-8000-000000000000","role":"authenticated"}';
select lives_ok($$ insert into public.programacoes (id, ump_id, titulo, inicio, visibilidade)
  values ('91000000-0000-4000-8000-000000000001', 'aaaaaaaa-0000-4000-8000-00000000000a', 'Reunião interna A', '2026-12-20 19:00-03', 'interna') $$,
  'secretário A cria programação interna');
select lives_ok($$ insert into public.programacoes (id, ump_id, titulo, inicio, visibilidade, local)
  values ('92000000-0000-4000-8000-000000000002', 'aaaaaaaa-0000-4000-8000-00000000000a', 'Culto jovem A', '2026-12-21 19:00-03', 'publica', '  Templo  ') $$,
  'secretário A cria programação pública');
select is((select local from public.programacoes where id = '92000000-0000-4000-8000-000000000002'), 'Templo', 'textos são aparados');
select throws_ok($$ insert into public.programacoes (ump_id, titulo, inicio)
  values ('bbbbbbbb-0000-4000-8000-00000000000b', 'Intrusa', '2026-12-20 19:00-03') $$,
  '42501', null, 'secretário A não cria na UMP B');
select throws_ok($$ insert into public.programacoes (ump_id, titulo, inicio)
  values (null, 'Intrusa na federação', '2026-12-20 19:00-03') $$,
  '42501', null, 'secretário da UMP não cria programação da federação');
select throws_ok($$ insert into public.programacoes (ump_id, titulo, inicio, fim)
  values ('aaaaaaaa-0000-4000-8000-00000000000a', 'Fim antes', '2026-12-20 19:00-03', '2026-12-20 18:00-03') $$,
  '23514', null, 'fim antes do início recusado');
select throws_ok($$ update public.programacoes set imagem_path = 'aaaaaaaa-0000-4000-8000-00000000000a/outra.webp'
  where id = '91000000-0000-4000-8000-000000000001' $$,
  '23514', null, 'imagem precisa ser a da própria programação');
select throws_ok($$ update public.programacoes set ump_id = 'bbbbbbbb-0000-4000-8000-00000000000b'
  where id = '91000000-0000-4000-8000-000000000001' $$,
  '42501', null, 'cliente não troca a UMP da programação');
reset role;

set local role authenticated;
set local request.jwt.claims to '{"sub":"a5000000-0000-4000-8000-000000000000","role":"authenticated"}';
select lives_ok($$ insert into public.programacoes (id, ump_id, titulo, inicio, visibilidade)
  values ('93000000-0000-4000-8000-000000000003', 'bbbbbbbb-0000-4000-8000-00000000000b', 'Reunião interna B', '2026-12-20 19:00-03', 'interna') $$,
  'secretário B cria na própria UMP');
select is((select count(*)::int from public.programacoes where id = '91000000-0000-4000-8000-000000000001'), 0,
  'secretário B não vê interna da UMP A');
select is((select count(*)::int from public.programacoes where id = '92000000-0000-4000-8000-000000000002'), 1,
  'secretário B vê a pública da UMP A');
update public.programacoes set titulo = 'Alterada' where id = '92000000-0000-4000-8000-000000000002';
select is((select titulo from public.programacoes where id = '92000000-0000-4000-8000-000000000002'), 'Culto jovem A',
  'secretário B não altera programação da UMP A');
reset role;

set local role authenticated;
set local request.jwt.claims to '{"sub":"a6000000-0000-4000-8000-000000000000","role":"authenticated"}';
select lives_ok($$ insert into public.programacoes (id, ump_id, titulo, inicio, visibilidade)
  values ('94000000-0000-4000-8000-000000000004', null, 'Conselho da federação', '2026-12-22 09:00-03', 'interna') $$,
  'mesa cria programação da federação');
select is((select count(*)::int from public.programacoes where id in
  ('91000000-0000-4000-8000-000000000001', '93000000-0000-4000-8000-000000000003')), 0,
  'mesa não vê as internas das UMPs');
reset role;

-- Presidente edita, tesoureiro e sócio só leem
set local role authenticated;
set local request.jwt.claims to '{"sub":"a2000000-0000-4000-8000-000000000000","role":"authenticated"}';
update public.programacoes set titulo = 'Reunião da diretoria A' where id = '91000000-0000-4000-8000-000000000001';
select is((select titulo from public.programacoes where id = '91000000-0000-4000-8000-000000000001'), 'Reunião da diretoria A',
  'presidente edita');
update public.programacoes set cancelada = true where id = '92000000-0000-4000-8000-000000000002';
select is((select cancelada from public.programacoes where id = '92000000-0000-4000-8000-000000000002'), true, 'presidente cancela');
reset role;

set local role authenticated;
set local request.jwt.claims to '{"sub":"a1000000-0000-4000-8000-000000000000","role":"authenticated"}';
select is((select count(*)::int from public.programacoes where id = '91000000-0000-4000-8000-000000000001'), 1,
  'tesoureiro lê a interna da própria UMP');
select throws_ok($$ insert into public.programacoes (ump_id, titulo, inicio)
  values ('aaaaaaaa-0000-4000-8000-00000000000a', 'Do tesoureiro', '2026-12-20 19:00-03') $$,
  '42501', null, 'tesoureiro não cria programação');
select throws_ok($$ select public.contas_de_socio('aaaaaaaa-0000-4000-8000-00000000000a') $$,
  '42501', null, 'tesoureiro não lista contas de sócio');
reset role;

set local role authenticated;
set local request.jwt.claims to '{"sub":"a4000000-0000-4000-8000-000000000000","role":"authenticated"}';
select is((select count(*)::int from public.programacoes where id in
  ('91000000-0000-4000-8000-000000000001', '92000000-0000-4000-8000-000000000002', '94000000-0000-4000-8000-000000000004')), 3,
  'sócio vê internas da UMP, públicas e internas da federação');
select is((select count(*)::int from public.programacoes where id = '93000000-0000-4000-8000-000000000003'), 0,
  'sócio não vê interna de outra UMP');
delete from public.programacoes;
select is((select count(*)::int from public.programacoes where id in
  ('91000000-0000-4000-8000-000000000001', '92000000-0000-4000-8000-000000000002')), 2, 'sócio não apaga');
reset role;

-- Pendente e anônimo: só públicas
set local role authenticated;
set local request.jwt.claims to '{"sub":"a7000000-0000-4000-8000-000000000000","role":"authenticated"}';
select is((select count(*)::int from public.programacoes where visibilidade = 'interna'), 0, 'pendente não vê internas');
reset role;
set local role anon;
set local request.jwt.claims to '{"role":"anon"}';
select is((select count(*)::int from public.programacoes where visibilidade = 'interna'), 0, 'anônimo não vê internas');
select is((select count(*)::int from public.programacoes where id = '92000000-0000-4000-8000-000000000002'), 1, 'anônimo vê a pública');
select throws_ok($$ insert into public.programacoes (ump_id, titulo, inicio) values (null, 'Anônima', now()) $$,
  '42501', null, 'anônimo não cria');
reset role;

-- Imagens no bucket privado
set local role authenticated;
set local request.jwt.claims to '{"sub":"a3000000-0000-4000-8000-000000000000","role":"authenticated"}';
select lives_ok($$ insert into storage.objects (bucket_id, name, metadata) values ('programacoes',
  'aaaaaaaa-0000-4000-8000-00000000000a/91000000-0000-4000-8000-000000000001.webp', '{"mimetype":"image/webp","size":10}') $$,
  'secretário envia a imagem da interna');
select lives_ok($$ insert into storage.objects (bucket_id, name, metadata) values ('programacoes',
  'aaaaaaaa-0000-4000-8000-00000000000a/92000000-0000-4000-8000-000000000002.webp', '{"mimetype":"image/webp","size":10}') $$,
  'secretário envia a imagem da pública');
select throws_ok($$ insert into storage.objects (bucket_id, name, metadata) values ('programacoes',
  'bbbbbbbb-0000-4000-8000-00000000000b/93000000-0000-4000-8000-000000000003.webp', '{"mimetype":"image/webp","size":10}') $$,
  '42501', null, 'secretário A não envia imagem de programação da UMP B');
select throws_ok($$ insert into storage.objects (bucket_id, name, metadata) values ('programacoes',
  'bbbbbbbb-0000-4000-8000-00000000000b/91000000-0000-4000-8000-000000000001.webp', '{"mimetype":"image/webp","size":10}') $$,
  '42501', null, 'pasta precisa ser a da UMP da programação');
update public.programacoes set imagem_path = 'aaaaaaaa-0000-4000-8000-00000000000a/91000000-0000-4000-8000-000000000001.webp'
  where id = '91000000-0000-4000-8000-000000000001';
update public.programacoes set imagem_path = 'aaaaaaaa-0000-4000-8000-00000000000a/92000000-0000-4000-8000-000000000002.webp'
  where id = '92000000-0000-4000-8000-000000000002';
reset role;

set local role anon;
set local request.jwt.claims to '{"role":"anon"}';
select is((select count(*)::int from storage.objects where bucket_id = 'programacoes'
  and name ~ '^(aaaaaaaa|bbbbbbbb)-0000-4000-8000-'), 1, 'anônimo só alcança a imagem da pública');
reset role;
set local role authenticated;
set local request.jwt.claims to '{"sub":"a5000000-0000-4000-8000-000000000000","role":"authenticated"}';
select is((select count(*)::int from storage.objects where bucket_id = 'programacoes'
  and name ~ '^(aaaaaaaa|bbbbbbbb)-0000-4000-8000-'), 1, 'secretário B não alcança a imagem da interna A');
reset role;
set local role authenticated;
set local request.jwt.claims to '{"sub":"a4000000-0000-4000-8000-000000000000","role":"authenticated"}';
select is((select count(*)::int from storage.objects where bucket_id = 'programacoes'
  and name ~ '^(aaaaaaaa|bbbbbbbb)-0000-4000-8000-'), 2, 'sócio A alcança as duas imagens da UMP A');
reset role;

-- Apagar: só no mesmo dia do cadastro
set local session_replication_role = replica;
update public.programacoes set criado_em = now() - interval '3 days' where id = '91000000-0000-4000-8000-000000000001';
set local session_replication_role = origin;
set local role authenticated;
set local request.jwt.claims to '{"sub":"a3000000-0000-4000-8000-000000000000","role":"authenticated"}';
delete from public.programacoes where id in ('91000000-0000-4000-8000-000000000001', '92000000-0000-4000-8000-000000000002');
select is((select count(*)::int from public.programacoes where id = '91000000-0000-4000-8000-000000000001'), 1,
  'programação antiga não se apaga (cancela-se)');
select is((select count(*)::int from public.programacoes where id = '92000000-0000-4000-8000-000000000002'), 0,
  'cadastro do mesmo dia pode ser apagado');

-- Ligar sócio à conta pelo secretário
select is((select count(*)::int from public.contas_de_socio('aaaaaaaa-0000-4000-8000-00000000000a')), 1,
  'secretário lista as contas de sócio da UMP');
select lives_ok($$ select public.ligar_socio_conta('51000000-0000-4000-8000-00000000000a', 'a4000000-0000-4000-8000-000000000000') $$,
  'secretário liga o cadastro à conta');
select lives_ok($$ select public.ligar_socio_conta('52000000-0000-4000-8000-00000000000a', 'a4000000-0000-4000-8000-000000000000') $$,
  'religar a conta a outro cadastro');
select is((select count(*)::int from public.socios where perfil_id = 'a4000000-0000-4000-8000-000000000000'), 1,
  'a conta fica ligada a um só cadastro');
select throws_ok($$ select public.ligar_socio_conta('51000000-0000-4000-8000-00000000000a', 'a1000000-0000-4000-8000-000000000000') $$,
  '22023', null, 'conta sem vínculo de sócio recusada');
reset role;
set local role authenticated;
set local request.jwt.claims to '{"sub":"a5000000-0000-4000-8000-000000000000","role":"authenticated"}';
select throws_ok($$ select public.ligar_socio_conta('51000000-0000-4000-8000-00000000000a', null) $$,
  '42501', null, 'secretário B não mexe em sócio da UMP A');
reset role;

-- UMP desativada: somente leitura
update public.umps set status = 'desativada' where id = 'bbbbbbbb-0000-4000-8000-00000000000b';
set local role authenticated;
set local request.jwt.claims to '{"sub":"a5000000-0000-4000-8000-000000000000","role":"authenticated"}';
select throws_ok($$ update public.programacoes set titulo = 'Desativada' where id = '93000000-0000-4000-8000-000000000003' $$,
  '55000', null, 'UMP desativada não edita programação');
reset role;

select * from finish();
rollback;
