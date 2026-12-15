-- Fase 2: UMP desativada somente leitura, diretorias com consentimento, storage público.
begin;
select plan(27);

insert into public.umps (id, nome, cidade, codigo_ibge, status) values
  ('aaaaaaaa-0000-4000-8000-00000000000a', 'UMP Teste A', 'João Pessoa', '2507507', 'ativa'),
  ('bbbbbbbb-0000-4000-8000-00000000000b', 'UMP Teste B', 'Cabedelo', '2503209', 'ativa'),
  ('dddddddd-0000-4000-8000-00000000000d', 'UMP Teste D', 'Santa Rita', '2513703', 'desativada');

insert into auth.users (id, instance_id, aud, role, email) values
  ('a0000000-0000-4000-8000-000000000000', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'admin@pgtap.test'),
  ('a1000000-0000-4000-8000-000000000000', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'pres.a@pgtap.test'),
  ('a2000000-0000-4000-8000-000000000000', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'socio.b@pgtap.test'),
  ('a6000000-0000-4000-8000-000000000000', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'pres.d@pgtap.test');
update public.perfis set status = 'ativo' where email like '%@pgtap.test';
insert into public.vinculos (perfil_id, ump_id, papel, inicio) values
  ('a0000000-0000-4000-8000-000000000000', null, 'admin_federacao', '2026-01-01'),
  ('a1000000-0000-4000-8000-000000000000', 'aaaaaaaa-0000-4000-8000-00000000000a', 'presidente_ump', '2026-01-01'),
  ('a2000000-0000-4000-8000-000000000000', 'bbbbbbbb-0000-4000-8000-00000000000b', 'socio', '2026-01-01'),
  ('a6000000-0000-4000-8000-000000000000', 'dddddddd-0000-4000-8000-00000000000d', 'presidente_ump', '2026-01-01');

insert into public.diretorias (id, ump_id, nome, cargo, gestao_inicio, publicar) values
  ('d1000000-0000-4000-8000-000000000001', null, 'Presidente Federação Fictício', 'Presidente', '2026-01-01', true),
  ('d1000000-0000-4000-8000-000000000002', null, 'Vice Fictícia Sem Consentimento', 'Vice-presidente', '2026-01-01', false),
  ('d1000000-0000-4000-8000-000000000003', 'bbbbbbbb-0000-4000-8000-00000000000b', 'Secretário B Fictício', 'Secretário', '2026-01-01', false);

-- 1-6: regras de esquema
select isnt((select consentimento_em from public.diretorias where id = 'd1000000-0000-4000-8000-000000000001'), null,
  'publicar carimba o consentimento');
select is((select consentimento_em from public.diretorias where id = 'd1000000-0000-4000-8000-000000000002'), null,
  'sem publicar, sem consentimento');
select throws_ok($$ update public.diretorias set foto_path = 'diretorias/federacao/x.webp'
  where id = 'd1000000-0000-4000-8000-000000000002' $$, '23514', null, 'foto exige publicação');
update public.diretorias set foto_path = 'diretorias/federacao/p.webp' where id = 'd1000000-0000-4000-8000-000000000001';
select throws_ok($$ update public.diretorias set publicar = false where id = 'd1000000-0000-4000-8000-000000000001' $$,
  '23514', null, 'despublicar exige remover a foto antes');
select throws_ok($$ update public.umps set nome = 'Outra' where id = 'dddddddd-0000-4000-8000-00000000000d' $$,
  '55000', null, 'UMP desativada é somente leitura');
select throws_ok($$ update public.umps set status = 'ativa', nome = 'Outra' where id = 'dddddddd-0000-4000-8000-00000000000d' $$,
  '55000', null, 'reativar não permite editar outros campos junto');

-- Anônimo: só diretoria publicada
set local role anon;
set local request.jwt.claims to '{"role":"anon"}';
select is((select count(*)::int from public.diretorias where id::text like 'd1000000%'), 1,
  'anônimo vê só a diretoria publicada');
select throws_ok($$ insert into public.diretorias (nome, cargo, gestao_inicio) values ('X', 'Cargo', '2026-01-01') $$,
  '42501', null, 'anônimo não grava diretoria');
reset role;

-- Presidente da UMP A
set local role authenticated;
set local request.jwt.claims to '{"sub":"a1000000-0000-4000-8000-000000000000","role":"authenticated"}';
select lives_ok($$ insert into public.diretorias (ump_id, nome, cargo, gestao_inicio)
  values ('aaaaaaaa-0000-4000-8000-00000000000a', 'Tesoureira A Fictícia', 'Tesoureira', '2026-01-01') $$,
  'presidente cria diretoria da própria UMP');
select throws_ok($$ insert into public.diretorias (ump_id, nome, cargo, gestao_inicio)
  values ('bbbbbbbb-0000-4000-8000-00000000000b', 'Intruso', 'Presidente', '2026-01-01') $$,
  '42501', null, 'presidente da UMP A não cria diretoria da UMP B');
select throws_ok($$ insert into public.diretorias (ump_id, nome, cargo, gestao_inicio)
  values (null, 'Intruso', 'Presidente', '2026-01-01') $$,
  '42501', null, 'presidente de UMP não cria diretoria da federação');
select is_empty($$ update public.diretorias set nome = 'Hackeado' where id = 'd1000000-0000-4000-8000-000000000003' returning id $$,
  'presidente da UMP A não altera diretoria da UMP B');
select is((select count(*)::int from public.diretorias where id = 'd1000000-0000-4000-8000-000000000003'), 0,
  'presidente da UMP A não vê diretoria não publicada da UMP B');
select is((select consentimento_por from public.diretorias where nome = 'Tesoureira A Fictícia'), null,
  'sem publicar não há consentimento');
select lives_ok($$ update public.diretorias set publicar = true where nome = 'Tesoureira A Fictícia' $$,
  'presidente registra consentimento');
select is((select consentimento_por from public.diretorias where nome = 'Tesoureira A Fictícia'),
  'a1000000-0000-4000-8000-000000000000'::uuid, 'consentimento registra quem marcou');
select is_empty($$ update public.umps set nome = 'X' where id = 'aaaaaaaa-0000-4000-8000-00000000000a' returning id $$,
  'presidente não altera cadastro da UMP');
reset role;

-- Storage
set local role authenticated;
set local request.jwt.claims to '{"sub":"a1000000-0000-4000-8000-000000000000","role":"authenticated"}';
select lives_ok($$ insert into storage.objects (bucket_id, name) values ('publico', 'diretorias/aaaaaaaa-0000-4000-8000-00000000000a/f1.webp') $$,
  'presidente envia foto da diretoria da própria UMP');
select throws_ok($$ insert into storage.objects (bucket_id, name) values ('publico', 'diretorias/bbbbbbbb-0000-4000-8000-00000000000b/f2.webp') $$,
  '42501', null, 'presidente não envia foto para a UMP B');
select throws_ok($$ insert into storage.objects (bucket_id, name) values ('publico', 'umps/aaaaaaaa-0000-4000-8000-00000000000a/logo.webp') $$,
  '42501', null, 'presidente não troca a logo da UMP');
select throws_ok($$ insert into storage.objects (bucket_id, name) values ('publico', 'qualquer.webp') $$,
  '42501', null, 'caminho fora do padrão é recusado');
reset role;

-- Sócio da UMP B: lê a diretoria da própria UMP, não edita
set local role authenticated;
set local request.jwt.claims to '{"sub":"a2000000-0000-4000-8000-000000000000","role":"authenticated"}';
select is((select count(*)::int from public.diretorias where id = 'd1000000-0000-4000-8000-000000000003'), 1,
  'sócio vê a diretoria da própria UMP');
select is_empty($$ update public.diretorias set nome = 'X' where id = 'd1000000-0000-4000-8000-000000000003' returning id $$,
  'sócio não edita a diretoria');
reset role;

-- Presidente de UMP desativada não edita
set local role authenticated;
set local request.jwt.claims to '{"sub":"a6000000-0000-4000-8000-000000000000","role":"authenticated"}';
select throws_ok($$ insert into public.diretorias (ump_id, nome, cargo, gestao_inicio)
  values ('dddddddd-0000-4000-8000-00000000000d', 'Nova', 'Presidente', '2026-01-01') $$,
  '42501', null, 'UMP desativada não recebe diretoria nova');
reset role;

-- Admin
set local role authenticated;
set local request.jwt.claims to '{"sub":"a0000000-0000-4000-8000-000000000000","role":"authenticated"}';
select lives_ok($$ insert into public.umps (nome, cidade, codigo_ibge) values ('UMP Nova Fictícia', 'Mamanguape', '2508901') $$,
  'admin cria UMP');
select lives_ok($$ update public.umps set status = 'desativada' where id = 'aaaaaaaa-0000-4000-8000-00000000000a' $$,
  'admin desativa UMP');
select lives_ok($$ insert into storage.objects (bucket_id, name) values ('publico', 'umps/bbbbbbbb-0000-4000-8000-00000000000b/logo.webp') $$,
  'admin envia logo de UMP');
reset role;

select * from finish();
rollback;
