-- Endurecimento de 31/12/2026: colunas públicas, gestão vigente, sócio sem vínculo, auditoria e limite de envios.
begin;
select plan(17);

insert into public.umps (id, nome, cidade, codigo_ibge, status) values
  ('aaaaaaaa-0000-4000-8000-00000000000a', 'UMP Teste A', 'João Pessoa', '2507507', 'ativa');
insert into auth.users (id, instance_id, aud, role, email) values
  ('a0000000-0000-4000-8000-000000000000', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'admin@pgtap.test'),
  ('a1000000-0000-4000-8000-000000000000', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'socio.a@pgtap.test'),
  ('a2000000-0000-4000-8000-000000000000', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'sec.a@pgtap.test'),
  ('a3000000-0000-4000-8000-000000000000', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'pendente@pgtap.test');
update public.perfis set status = 'ativo' where email like '%@pgtap.test' and email <> 'pendente@pgtap.test';
insert into public.vinculos (id, perfil_id, ump_id, papel, inicio) values
  ('b0000000-0000-4000-8000-000000000000', 'a0000000-0000-4000-8000-000000000000', null, 'admin_federacao', '2026-01-01'),
  ('b1000000-0000-4000-8000-000000000000', 'a1000000-0000-4000-8000-000000000000', 'aaaaaaaa-0000-4000-8000-00000000000a', 'socio', '2026-01-01'),
  ('b2000000-0000-4000-8000-000000000000', 'a2000000-0000-4000-8000-000000000000', 'aaaaaaaa-0000-4000-8000-00000000000a', 'secretario_ump', '2026-01-01');
insert into public.socios (id, ump_id, perfil_id, nome, data_nascimento, admitido_em) values
  ('50000000-0000-4000-8000-000000000000', 'aaaaaaaa-0000-4000-8000-00000000000a', 'a1000000-0000-4000-8000-000000000000',
   'Sócio Fictício', '2000-01-01', '2020-01-01');
insert into public.cobrancas (ump_id, socio_id, competencia, modalidade, valor_centavos) values
  ('aaaaaaaa-0000-4000-8000-00000000000a', '50000000-0000-4000-8000-000000000000', '2026-01-01', 'mensal', 1000);
insert into public.diretorias (id, ump_id, nome, cargo, gestao_inicio, gestao_fim, publicar) values
  ('d1000000-0000-4000-8000-000000000001', 'aaaaaaaa-0000-4000-8000-00000000000a', 'Atual', 'Presidente', '2020-01-01', null, true),
  ('d1000000-0000-4000-8000-000000000002', 'aaaaaaaa-0000-4000-8000-00000000000a', 'Antiga', 'Presidente', '2018-01-01', '2019-12-31', true),
  ('d1000000-0000-4000-8000-000000000003', 'aaaaaaaa-0000-4000-8000-00000000000a', 'Futura', 'Presidente', '2099-01-01', null, true);

-- Anônimo
set local role anon;
set local request.jwt.claims to '{"role":"anon"}';
select throws_ok($$ select criado_por from public.umps $$, '42501', null, 'anônimo não lê quem criou a UMP');
select throws_ok($$ select consentimento_por from public.diretorias $$, '42501', null, 'anônimo não lê quem registrou o consentimento');
select throws_ok($$ select criado_por from public.programacoes $$, '42501', null, 'anônimo não lê quem criou a programação');
select throws_ok($$ select criado_por from public.documentos $$, '42501', null, 'anônimo não lê quem publicou o documento');
select lives_ok($$ select id, nome, igreja, cidade, codigo_ibge, data_organizacao, status, logo_path, redes_sociais from public.umps $$,
  'anônimo lê as colunas do site');
select results_eq($$ select nome from public.diretorias where id::text like 'd1000000%' $$, array['Atual'],
  'anônimo vê só a gestão vigente');
reset role;

-- Conta pendente
set local role authenticated;
set local request.jwt.claims to '{"sub":"a3000000-0000-4000-8000-000000000000","role":"authenticated"}';
select results_eq($$ select nome from public.diretorias where id::text like 'd1000000%' $$, array['Atual'],
  'pendente vê só a gestão vigente');

-- Secretário da UMP continua vendo o histórico dela
set local request.jwt.claims to '{"sub":"a2000000-0000-4000-8000-000000000000","role":"authenticated"}';
select is((select count(*)::int from public.diretorias where id::text like 'd1000000%'), 3, 'a própria UMP vê o histórico da diretoria');

-- Sócio com vínculo
set local request.jwt.claims to '{"sub":"a1000000-0000-4000-8000-000000000000","role":"authenticated"}';
select is((select count(*)::int from public.socios), 1, 'sócio com vínculo lê o próprio cadastro');
select is((select count(*)::int from public.cobrancas), 1, 'sócio com vínculo lê as próprias cobranças');
reset role;

-- Sócio com vínculo encerrado
update public.vinculos set encerrado_em = now() where id = 'b1000000-0000-4000-8000-000000000000';
set local role authenticated;
select is((select count(*)::int from public.socios), 0, 'sem vínculo, não lê o cadastro');
select is((select count(*)::int from public.cobrancas), 0, 'sem vínculo, não lê as cobranças');
reset role;

-- Auditoria de documentos
set local role authenticated;
set local request.jwt.claims to '{"sub":"a0000000-0000-4000-8000-000000000000","role":"authenticated"}';
insert into public.documentos (id, titulo, categoria, tipo, url) values
  ('d9000000-0000-4000-8000-000000000009', 'Link fictício', 'Testes', 'link', 'https://exemplo.test/x');
delete from public.documentos where id = 'd9000000-0000-4000-8000-000000000009';
select results_eq($$ select acao from public.auditoria where registro_id = 'd9000000-0000-4000-8000-000000000009' order by acao $$,
  array['delete', 'insert'], 'publicar e apagar documento fica na auditoria');
set local request.jwt.claims to '{"sub":"a2000000-0000-4000-8000-000000000000","role":"authenticated"}';
select is_empty($$ select 1 from public.auditoria where tabela = 'documentos' $$, 'secretário não lê a auditoria de documentos');

-- Limite de arquivos não registrados
select ok(privado.pode_gravar_envio('aaaaaaaa-0000-4000-8000-00000000000a/e0000000-0000-4000-8000-000000000099.pdf'),
  'secretário pode enviar abaixo do limite');
reset role;
insert into storage.objects (bucket_id, name)
  select 'envios', 'aaaaaaaa-0000-4000-8000-00000000000a/e0000000-0000-4000-8000-0000000000' || lpad(n::text, 2, '0') || '.pdf'
    from generate_series(1, 20) n;
set local role authenticated;
select ok(not privado.pode_gravar_envio('aaaaaaaa-0000-4000-8000-00000000000a/e0000000-0000-4000-8000-000000000099.pdf'),
  'com 20 arquivos sem registro em 24 h, o envio é recusado');
reset role;
update storage.objects set created_at = now() - interval '2 days' where bucket_id = 'envios';
set local role authenticated;
select ok(privado.pode_gravar_envio('aaaaaaaa-0000-4000-8000-00000000000a/e0000000-0000-4000-8000-000000000099.pdf'),
  'passadas 24 h, volta a aceitar');
reset role;

select * from finish();
rollback;
