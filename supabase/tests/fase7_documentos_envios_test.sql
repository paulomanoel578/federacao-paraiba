-- Fase 7: documentos (públicos, internos, GTSI) e envios das UMPs à federação.
begin;
select plan(44);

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
  ('a7000000-0000-4000-8000-000000000000', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'pendente@pgtap.test'),
  ('a8000000-0000-4000-8000-000000000000', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'tes.fed@pgtap.test');
update public.perfis set status = 'ativo' where email like '%@pgtap.test' and email <> 'pendente@pgtap.test';
insert into public.vinculos (perfil_id, ump_id, papel, inicio) values
  ('a0000000-0000-4000-8000-000000000000', null, 'admin_federacao', '2026-01-01'),
  ('a1000000-0000-4000-8000-000000000000', 'aaaaaaaa-0000-4000-8000-00000000000a', 'tesoureiro_ump', '2026-01-01'),
  ('a2000000-0000-4000-8000-000000000000', 'aaaaaaaa-0000-4000-8000-00000000000a', 'presidente_ump', '2026-01-01'),
  ('a3000000-0000-4000-8000-000000000000', 'aaaaaaaa-0000-4000-8000-00000000000a', 'secretario_ump', '2026-01-01'),
  ('a4000000-0000-4000-8000-000000000000', 'aaaaaaaa-0000-4000-8000-00000000000a', 'socio', '2026-01-01'),
  ('a5000000-0000-4000-8000-000000000000', 'bbbbbbbb-0000-4000-8000-00000000000b', 'secretario_ump', '2026-01-01'),
  ('a6000000-0000-4000-8000-000000000000', null, 'mesa_federacao', '2026-01-01'),
  ('a8000000-0000-4000-8000-000000000000', null, 'tesoureiro_federacao', '2026-01-01');

-- ---------------------------------------------------------------------------
-- Documentos (admin)
-- ---------------------------------------------------------------------------
set local role authenticated;
set local request.jwt.claims to '{"sub":"a0000000-0000-4000-8000-000000000000","role":"authenticated"}';
select lives_ok($$ insert into storage.objects (bucket_id, name, metadata) values
  ('documentos', 'd1000000-0000-4000-8000-000000000001.pdf', '{"mimetype":"application/pdf","size":2048}'),
  ('documentos', 'd2000000-0000-4000-8000-000000000002.pdf', '{"mimetype":"application/pdf","size":4096}'),
  ('documentos', 'd3000000-0000-4000-8000-000000000003.pptx',
    '{"mimetype":"application/vnd.openxmlformats-officedocument.presentationml.presentation","size":9000}') $$,
  'admin envia arquivos da biblioteca');
select lives_ok($$ insert into public.documentos (id, titulo, categoria, tipo, path, gtsi, versao, data_versao, publico)
  values ('d1000000-0000-4000-8000-000000000001', 'GTSI', 'GTSI', 'arquivo', 'd1000000-0000-4000-8000-000000000001.pdf',
    true, '2025', '2025-06-01', true) $$, 'admin publica o GTSI');
select is((select mime || ' ' || tamanho_bytes from public.documentos where id = 'd1000000-0000-4000-8000-000000000001'),
  'application/pdf 2048', 'tipo e tamanho vêm do Storage');
select lives_ok($$ insert into public.documentos (id, titulo, categoria, tipo, path, publico)
  values ('d2000000-0000-4000-8000-000000000002', 'Modelo de relatório', 'Modelos', 'arquivo',
    'd2000000-0000-4000-8000-000000000002.pdf', false) $$, 'documento interno');
select lives_ok($$ insert into public.documentos (titulo, categoria, tipo, url, publico)
  values ('Vídeo de treinamento', 'Vídeos', 'link', 'https://exemplo.test/video', true) $$, 'link público');
select throws_ok($$ insert into public.documentos (titulo, categoria, tipo, url)
  values ('Link inseguro', 'Vídeos', 'link', 'http://exemplo.test/x') $$, '23514', null, 'link precisa ser https');
select throws_ok($$ insert into public.documentos (id, titulo, categoria, tipo, path, gtsi, data_versao)
  values ('d3000000-0000-4000-8000-000000000003', 'GTSI em slides', 'GTSI', 'arquivo',
    'd3000000-0000-4000-8000-000000000003.pptx', true, '2026-01-01') $$, '22023', null, 'GTSI só em PDF');
select throws_ok($$ insert into public.documentos (id, titulo, categoria, tipo, path)
  values ('d4000000-0000-4000-8000-000000000004', 'Sem arquivo', 'Modelos', 'arquivo',
    'd4000000-0000-4000-8000-000000000004.pdf') $$, '22023', null, 'arquivo precisa existir no Storage');
select throws_ok($$ insert into public.documentos (id, titulo, categoria, tipo, path)
  values ('d5000000-0000-4000-8000-000000000005', 'Arquivo de outro', 'Modelos', 'arquivo',
    'd2000000-0000-4000-8000-000000000002.pdf') $$, '23514', null, 'documento só aponta para o próprio arquivo');
select throws_ok($$ insert into public.documentos (titulo, categoria, tipo)
  values ('Sem nada', 'Modelos', 'arquivo') $$, '23514', null, 'documento do tipo arquivo exige arquivo');
reset role;

-- Mesa não publica documentos
set local role authenticated;
set local request.jwt.claims to '{"sub":"a6000000-0000-4000-8000-000000000000","role":"authenticated"}';
select throws_ok($$ insert into public.documentos (titulo, categoria, tipo, url) values ('Da mesa', 'X', 'link', 'https://x.test') $$,
  '42501', null, 'mesa não publica documento');
select throws_ok($$ insert into storage.objects (bucket_id, name, metadata) values
  ('documentos', 'd6000000-0000-4000-8000-000000000006.pdf', '{"mimetype":"application/pdf","size":1}') $$,
  '42501', null, 'mesa não envia arquivo da biblioteca');
reset role;

-- Leitura
set local role anon;
set local request.jwt.claims to '{"role":"anon"}';
select is((select count(*)::int from public.documentos where not publico), 0, 'anônimo não vê documento interno');
select is((select count(*)::int from public.documentos where id = 'd1000000-0000-4000-8000-000000000001'), 1, 'anônimo vê o GTSI público');
select is((select count(*)::int from storage.objects where bucket_id = 'documentos'
  and name in ('d1000000-0000-4000-8000-000000000001.pdf', 'd2000000-0000-4000-8000-000000000002.pdf')), 1,
  'anônimo só alcança o arquivo público');
reset role;
set local role authenticated;
set local request.jwt.claims to '{"sub":"a4000000-0000-4000-8000-000000000000","role":"authenticated"}';
select is((select count(*)::int from public.documentos where id in
  ('d1000000-0000-4000-8000-000000000001', 'd2000000-0000-4000-8000-000000000002')), 2, 'sócio vê documentos internos');
select is((select count(*)::int from storage.objects where bucket_id = 'documentos'
  and name = 'd3000000-0000-4000-8000-000000000003.pptx'), 0, 'arquivo sem documento não aparece para o sócio');
update public.documentos set titulo = 'Alterado pelo sócio' where id = 'd2000000-0000-4000-8000-000000000002';
select is((select titulo from public.documentos where id = 'd2000000-0000-4000-8000-000000000002'), 'Modelo de relatório',
  'sócio não edita documento');
reset role;
set local role authenticated;
set local request.jwt.claims to '{"sub":"a7000000-0000-4000-8000-000000000000","role":"authenticated"}';
select is((select count(*)::int from public.documentos where not publico), 0, 'pendente não vê documento interno');
reset role;

-- ---------------------------------------------------------------------------
-- Envios
-- ---------------------------------------------------------------------------
set local role authenticated;
set local request.jwt.claims to '{"sub":"a3000000-0000-4000-8000-000000000000","role":"authenticated"}';
select lives_ok($$ insert into storage.objects (bucket_id, name, metadata) values ('envios',
  'aaaaaaaa-0000-4000-8000-00000000000a/e1000000-0000-4000-8000-000000000001.pdf', '{"mimetype":"application/pdf","size":3000}') $$,
  'secretário A envia o arquivo');
select is((select status::text || ' ' || mime || ' ' || tamanho_bytes from public.registrar_envio(
  'e1000000-0000-4000-8000-000000000001', 'aaaaaaaa-0000-4000-8000-00000000000a', 'relatorio_anual', 'Relatório 2026', 2026,
  'aaaaaaaa-0000-4000-8000-00000000000a/e1000000-0000-4000-8000-000000000001.pdf')),
  'enviado application/pdf 3000', 'envio registrado com tipo e tamanho do servidor');
select throws_ok($$ insert into storage.objects (bucket_id, name, metadata) values ('envios',
  'aaaaaaaa-0000-4000-8000-00000000000a/e1000000-0000-4000-8000-000000000001.jpg', '{"mimetype":"image/jpeg","size":1}') $$,
  '42501', null, 'não envia outro arquivo para um envio já registrado');
select throws_ok($$ insert into storage.objects (bucket_id, name, metadata) values ('envios',
  'bbbbbbbb-0000-4000-8000-00000000000b/e2000000-0000-4000-8000-000000000002.pdf', '{"mimetype":"application/pdf","size":1}') $$,
  '42501', null, 'secretário A não envia em nome da UMP B');
select throws_ok($$ select public.registrar_envio(
  'e3000000-0000-4000-8000-000000000003', 'aaaaaaaa-0000-4000-8000-00000000000a', 'oficio', 'Sem arquivo', null,
  'aaaaaaaa-0000-4000-8000-00000000000a/e3000000-0000-4000-8000-000000000003.pdf') $$,
  '22023', null, 'registrar exige o arquivo no Storage');
select throws_ok($$ select public.registrar_envio(
  'e4000000-0000-4000-8000-000000000004', 'aaaaaaaa-0000-4000-8000-00000000000a', 'oficio', 'Arquivo alheio', null,
  'aaaaaaaa-0000-4000-8000-00000000000a/e1000000-0000-4000-8000-000000000001.pdf') $$,
  '22023', null, 'o caminho precisa ser o do próprio envio');
select throws_ok($$ select public.responder_envio('e1000000-0000-4000-8000-000000000001', 'recebido') $$,
  '42501', null, 'UMP não responde o próprio envio');
select throws_ok($$ update public.envios set status = 'recebido' $$, '42501', null, 'cliente não altera envio direto');
reset role;

set local role authenticated;
set local request.jwt.claims to '{"sub":"a2000000-0000-4000-8000-000000000000","role":"authenticated"}';
select is((select count(*)::int from public.envios where ump_id = 'aaaaaaaa-0000-4000-8000-00000000000a'), 1, 'presidente vê os envios da UMP');
select is((select count(*)::int from storage.objects where bucket_id = 'envios'
  and name like 'aaaaaaaa-0000-4000-8000-00000000000a/%'), 1, 'presidente alcança o arquivo');
reset role;

set local role authenticated;
set local request.jwt.claims to '{"sub":"a5000000-0000-4000-8000-000000000000","role":"authenticated"}';
select is((select count(*)::int from public.envios where ump_id = 'aaaaaaaa-0000-4000-8000-00000000000a'), 0, 'UMP B não vê envio da UMP A');
select is((select count(*)::int from storage.objects where bucket_id = 'envios'
  and name like 'aaaaaaaa-0000-4000-8000-00000000000a/%'), 0, 'UMP B não alcança o arquivo da UMP A');
reset role;

set local role authenticated;
set local request.jwt.claims to '{"sub":"a4000000-0000-4000-8000-000000000000","role":"authenticated"}';
select is((select count(*)::int from public.envios), 0, 'sócio não vê envios');
select throws_ok($$ select public.registrar_envio(
  'e5000000-0000-4000-8000-000000000005', 'aaaaaaaa-0000-4000-8000-00000000000a', 'oficio', 'Do sócio', null,
  'aaaaaaaa-0000-4000-8000-00000000000a/e5000000-0000-4000-8000-000000000005.pdf') $$,
  '42501', null, 'sócio não envia à federação');
reset role;

set local role authenticated;
set local request.jwt.claims to '{"sub":"a8000000-0000-4000-8000-000000000000","role":"authenticated"}';
select is((select count(*)::int from public.envios), 0, 'tesoureiro da federação não vê envios');
reset role;

-- Mesa: vê, devolve com observação
set local role authenticated;
set local request.jwt.claims to '{"sub":"a6000000-0000-4000-8000-000000000000","role":"authenticated"}';
select is((select count(*)::int from public.envios where ump_id = 'aaaaaaaa-0000-4000-8000-00000000000a'), 1, 'mesa vê os envios');
select throws_ok($$ select public.responder_envio('e1000000-0000-4000-8000-000000000001', 'devolvido', '') $$,
  '22023', null, 'devolução exige observação');
select is((select status::text from public.responder_envio('e1000000-0000-4000-8000-000000000001', 'devolvido', 'Falta a assinatura')),
  'devolvido', 'mesa devolve com observação');
select throws_ok($$ select public.responder_envio('e1000000-0000-4000-8000-000000000001', 'recebido') $$,
  '55000', null, 'não responde duas vezes');
reset role;

-- Reenvio pela UMP A, recebido pelo admin
set local role authenticated;
set local request.jwt.claims to '{"sub":"a3000000-0000-4000-8000-000000000000","role":"authenticated"}';
select lives_ok($$ insert into storage.objects (bucket_id, name, metadata) values ('envios',
  'aaaaaaaa-0000-4000-8000-00000000000a/e6000000-0000-4000-8000-000000000006.pdf', '{"mimetype":"application/pdf","size":3100}') $$,
  'envia o arquivo corrigido');
select is((select reenvio_de::text from public.registrar_envio(
  'e6000000-0000-4000-8000-000000000006', 'aaaaaaaa-0000-4000-8000-00000000000a', 'relatorio_anual', 'Relatório 2026 (assinado)', 2026,
  'aaaaaaaa-0000-4000-8000-00000000000a/e6000000-0000-4000-8000-000000000006.pdf', 'e1000000-0000-4000-8000-000000000001')),
  'e1000000-0000-4000-8000-000000000001', 'reenvio aponta o envio devolvido');
reset role;
set local role authenticated;
set local request.jwt.claims to '{"sub":"a0000000-0000-4000-8000-000000000000","role":"authenticated"}';
select is((select status::text from public.responder_envio('e6000000-0000-4000-8000-000000000006', 'recebido')), 'recebido',
  'admin marca recebido');
reset role;

-- Reenvio só de devolvido; envio não se apaga; UMP desativada não envia
set local role authenticated;
set local request.jwt.claims to '{"sub":"a3000000-0000-4000-8000-000000000000","role":"authenticated"}';
insert into storage.objects (bucket_id, name, metadata) values ('envios',
  'aaaaaaaa-0000-4000-8000-00000000000a/e7000000-0000-4000-8000-000000000007.pdf', '{"mimetype":"application/pdf","size":1}');
select throws_ok($$ select public.registrar_envio(
  'e7000000-0000-4000-8000-000000000007', 'aaaaaaaa-0000-4000-8000-00000000000a', 'oficio', 'Reenvio indevido', null,
  'aaaaaaaa-0000-4000-8000-00000000000a/e7000000-0000-4000-8000-000000000007.pdf', 'e6000000-0000-4000-8000-000000000006') $$,
  '22023', null, 'não reenvia o que foi recebido');
reset role;
select throws_ok($$ delete from public.envios $$, '55000', null, 'envio não se apaga, nem pelo banco');
update public.umps set status = 'desativada' where id = 'bbbbbbbb-0000-4000-8000-00000000000b';
set local role authenticated;
set local request.jwt.claims to '{"sub":"a5000000-0000-4000-8000-000000000000","role":"authenticated"}';
select throws_ok($$ insert into storage.objects (bucket_id, name, metadata) values ('envios',
  'bbbbbbbb-0000-4000-8000-00000000000b/e8000000-0000-4000-8000-000000000008.pdf', '{"mimetype":"application/pdf","size":1}') $$,
  '42501', null, 'UMP desativada não envia');
reset role;

select * from finish();
rollback;
