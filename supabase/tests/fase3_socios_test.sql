-- Fase 3: sócios. Isolamento entre UMPs, papéis, desligamento, exclusão só no mesmo dia,
-- federação só com totais (nem pela auditoria), configurações.
begin;
select plan(32);

insert into public.umps (id, nome, cidade, codigo_ibge, status) values
  ('aaaaaaaa-0000-4000-8000-00000000000a', 'UMP Teste A', 'João Pessoa', '2507507', 'ativa'),
  ('bbbbbbbb-0000-4000-8000-00000000000b', 'UMP Teste B', 'Cabedelo', '2503209', 'ativa'),
  ('dddddddd-0000-4000-8000-00000000000d', 'UMP Teste D', 'Santa Rita', '2513703', 'ativa');

insert into auth.users (id, instance_id, aud, role, email) values
  ('a0000000-0000-4000-8000-000000000000', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'admin@pgtap.test'),
  ('a1000000-0000-4000-8000-000000000000', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'sec.a@pgtap.test'),
  ('a2000000-0000-4000-8000-000000000000', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'pres.a@pgtap.test'),
  ('a3000000-0000-4000-8000-000000000000', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'tes.a@pgtap.test'),
  ('a4000000-0000-4000-8000-000000000000', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'socio.a@pgtap.test'),
  ('a5000000-0000-4000-8000-000000000000', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'sec.b@pgtap.test'),
  ('a6000000-0000-4000-8000-000000000000', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'sec.d@pgtap.test'),
  ('a7000000-0000-4000-8000-000000000000', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'mesa@pgtap.test');
update public.perfis set status = 'ativo' where email like '%@pgtap.test';
insert into public.vinculos (perfil_id, ump_id, papel, inicio) values
  ('a0000000-0000-4000-8000-000000000000', null, 'admin_federacao', '2026-01-01'),
  ('a1000000-0000-4000-8000-000000000000', 'aaaaaaaa-0000-4000-8000-00000000000a', 'secretario_ump', '2026-01-01'),
  ('a2000000-0000-4000-8000-000000000000', 'aaaaaaaa-0000-4000-8000-00000000000a', 'presidente_ump', '2026-01-01'),
  ('a3000000-0000-4000-8000-000000000000', 'aaaaaaaa-0000-4000-8000-00000000000a', 'tesoureiro_ump', '2026-01-01'),
  ('a4000000-0000-4000-8000-000000000000', 'aaaaaaaa-0000-4000-8000-00000000000a', 'socio', '2026-01-01'),
  ('a5000000-0000-4000-8000-000000000000', 'bbbbbbbb-0000-4000-8000-00000000000b', 'secretario_ump', '2026-01-01'),
  ('a6000000-0000-4000-8000-000000000000', 'dddddddd-0000-4000-8000-00000000000d', 'secretario_ump', '2026-01-01'),
  ('a7000000-0000-4000-8000-000000000000', null, 'mesa_federacao', '2026-01-01');

-- Sócios fictícios
insert into public.socios (id, ump_id, perfil_id, nome, data_nascimento, categoria, situacao, admitido_em, desligado_em) values
  ('50000000-0000-4000-8000-000000000001', 'aaaaaaaa-0000-4000-8000-00000000000a', null, 'Sócio Um Fictício', '2000-03-10', 'ativo', 'arrolado', '2020-01-01', null),
  ('50000000-0000-4000-8000-000000000002', 'aaaaaaaa-0000-4000-8000-00000000000a', null, 'Sócia Dois Fictícia', '1985-07-20', 'cooperador', 'arrolado', '2019-01-01', null),
  ('50000000-0000-4000-8000-000000000003', 'aaaaaaaa-0000-4000-8000-00000000000a', null, 'Sócio Três Fictício', '1999-01-01', 'ativo', 'desligado', '2018-01-01', '2026-06-01'),
  ('50000000-0000-4000-8000-000000000004', 'aaaaaaaa-0000-4000-8000-00000000000a', 'a4000000-0000-4000-8000-000000000000', 'Sócia Quatro Fictícia', '2003-12-01', 'ativo', 'arrolado', '2022-01-01', null),
  ('50000000-0000-4000-8000-000000000005', 'bbbbbbbb-0000-4000-8000-00000000000b', null, 'Sócio Cinco Fictício', '2001-05-05', 'ativo', 'arrolado', '2021-01-01', null),
  ('50000000-0000-4000-8000-000000000006', 'dddddddd-0000-4000-8000-00000000000d', null, 'Sócio Seis Fictício', '2002-02-02', 'ativo', 'arrolado', '2021-01-01', null);
update public.umps set status = 'desativada' where id = 'dddddddd-0000-4000-8000-00000000000d';
-- Sócio 2 foi cadastrado há meses (para testar que não pode ser excluído).
alter table public.socios disable trigger socios_carimbo;
update public.socios set criado_em = '2026-01-10 12:00-03' where id = '50000000-0000-4000-8000-000000000002';
alter table public.socios enable trigger socios_carimbo;

-- 1-2: esquema
select throws_ok($$ update public.socios set situacao = 'desligado' where id = '50000000-0000-4000-8000-000000000005' $$,
  '23514', null, 'desligar exige a data de desligamento');
select is((select faixa_idade_min || '-' || faixa_idade_max from public.configuracoes), '19-35',
  'faixa etária padrão 19 a 35');

-- Anônimo
set local role anon;
set local request.jwt.claims to '{"role":"anon"}';
select throws_ok($$ select count(*) from public.socios $$, '42501', null, 'anônimo não lê sócios');
reset role;

-- Federação: admin e mesa só veem totais
set local role authenticated;
set local request.jwt.claims to '{"sub":"a0000000-0000-4000-8000-000000000000","role":"authenticated"}';
select is((select count(*)::int from public.socios), 0, 'admin não lê nomes de sócios');
select is((select ativos || '/' || cooperadores from public.totais_socios() where ump_id = 'aaaaaaaa-0000-4000-8000-00000000000a'),
  '2/1', 'admin vê totais: arrolados por categoria (desligado fora)');
select is((select count(*)::int from public.auditoria where tabela = 'socios'), 0,
  'admin não lê sócios pela auditoria');
select lives_ok($$ update public.configuracoes set faixa_idade_min = 18 $$, 'admin altera a faixa etária');
select throws_ok($$ update public.configuracoes set faixa_idade_min = 40 $$, '23514', null, 'faixa inválida recusada');
select throws_ok($$ insert into public.socios (ump_id, nome, data_nascimento, admitido_em)
  values ('aaaaaaaa-0000-4000-8000-00000000000a', 'Intruso', '2000-01-01', '2026-01-01') $$,
  '42501', null, 'admin não cadastra sócio');
reset role;

set local role authenticated;
set local request.jwt.claims to '{"sub":"a7000000-0000-4000-8000-000000000000","role":"authenticated"}';
select is((select count(*)::int from public.totais_socios() where ump_nome like 'UMP Teste _'), 3, 'mesa da federação vê totais de todas as UMPs');
reset role;

-- Secretário da UMP A
set local role authenticated;
set local request.jwt.claims to '{"sub":"a1000000-0000-4000-8000-000000000000","role":"authenticated"}';
select is((select count(*)::int from public.socios where ump_id = 'aaaaaaaa-0000-4000-8000-00000000000a'), 4,
  'secretário vê os sócios da própria UMP');
select is((select count(*)::int from public.socios where ump_id <> 'aaaaaaaa-0000-4000-8000-00000000000a'), 0,
  'secretário da UMP A não vê sócio da UMP B');
select throws_ok($$ select * from public.totais_socios() $$, '42501', null, 'secretário não usa os totais da federação');
select is_empty($$ update public.configuracoes set faixa_idade_max = 99 returning id $$, 'secretário não altera configurações');
select lives_ok($$ insert into public.socios (ump_id, nome, data_nascimento, admitido_em, telefone, email)
  values ('aaaaaaaa-0000-4000-8000-00000000000a', '  Novo Sócio Fictício ', '2004-04-04', '2026-02-01', '(83) 99999-0000', 'Novo@Exemplo.Test') $$,
  'secretário cadastra sócio na própria UMP');
select is((select nome || '|' || email from public.socios where nome = 'Novo Sócio Fictício'),
  'Novo Sócio Fictício|novo@exemplo.test', 'nome aparado e e-mail em minúsculas');
select throws_ok($$ insert into public.socios (ump_id, nome, data_nascimento, admitido_em)
  values ('aaaaaaaa-0000-4000-8000-00000000000a', 'novo sócio fictício', '2004-04-04', '2026-02-01') $$,
  '23505', null, 'cadastro duplicado recusado');
select throws_ok($$ insert into public.socios (ump_id, nome, data_nascimento, admitido_em)
  values ('bbbbbbbb-0000-4000-8000-00000000000b', 'Intruso', '2000-01-01', '2026-01-01') $$,
  '42501', null, 'secretário da UMP A não cadastra na UMP B');
select throws_ok($$ insert into public.socios (ump_id, nome, data_nascimento, admitido_em)
  values ('aaaaaaaa-0000-4000-8000-00000000000a', 'Do Futuro', '2099-01-01', '2099-01-01') $$,
  '23514', null, 'nascimento no futuro recusado');
select is_empty($$ update public.socios set nome = 'Hackeado' where id = '50000000-0000-4000-8000-000000000005' returning id $$,
  'secretário da UMP A não altera sócio da UMP B');
select throws_ok($$ update public.socios set perfil_id = 'a1000000-0000-4000-8000-000000000000' where id = '50000000-0000-4000-8000-000000000001' $$,
  '42501', null, 'cliente não liga sócio a uma conta');
select throws_ok($$ update public.socios set ump_id = 'bbbbbbbb-0000-4000-8000-00000000000b' where id = '50000000-0000-4000-8000-000000000001' $$,
  '42501', null, 'sócio não muda de UMP');
select lives_ok($$ update public.socios set situacao = 'desligado', desligado_em = '2026-12-01' where id = '50000000-0000-4000-8000-000000000001' $$,
  'secretário desliga sócio');
select is_empty($$ delete from public.socios where id = '50000000-0000-4000-8000-000000000002' returning id $$,
  'cadastro antigo não é excluído (só desligado)');
select isnt_empty($$ delete from public.socios where nome = 'Novo Sócio Fictício' returning id $$,
  'cadastro feito hoje pode ser excluído (correção)');
select is((select count(*)::int from public.auditoria
  where tabela = 'socios' and criado_por = 'a1000000-0000-4000-8000-000000000000'), 3,
  'secretário lê a auditoria dos sócios da própria UMP');
select is((select count(*)::int from public.auditoria where registro_id = '50000000-0000-4000-8000-000000000005'), 0,
  'secretário da UMP A não lê a auditoria de sócio da UMP B');
reset role;

-- Presidente e tesoureiro: só leitura
set local role authenticated;
set local request.jwt.claims to '{"sub":"a2000000-0000-4000-8000-000000000000","role":"authenticated"}';
select is((select count(*)::int from public.socios), 4, 'presidente lê os sócios da UMP');
select throws_ok($$ insert into public.socios (ump_id, nome, data_nascimento, admitido_em)
  values ('aaaaaaaa-0000-4000-8000-00000000000a', 'Pelo Presidente', '2000-01-01', '2026-01-01') $$,
  '42501', null, 'presidente não cadastra sócio');
reset role;

set local role authenticated;
set local request.jwt.claims to '{"sub":"a3000000-0000-4000-8000-000000000000","role":"authenticated"}';
select is_empty($$ update public.socios set nome = 'Pelo Tesoureiro' where id = '50000000-0000-4000-8000-000000000002' returning id $$,
  'tesoureiro não altera sócio');
reset role;

-- Sócio: só o próprio cadastro
set local role authenticated;
set local request.jwt.claims to '{"sub":"a4000000-0000-4000-8000-000000000000","role":"authenticated"}';
select is((select string_agg(nome, ',') from public.socios), 'Sócia Quatro Fictícia', 'sócio vê só o próprio cadastro');
reset role;

-- UMP desativada
set local role authenticated;
set local request.jwt.claims to '{"sub":"a6000000-0000-4000-8000-000000000000","role":"authenticated"}';
select throws_ok($$ update public.socios set nome = 'Outro' where id = '50000000-0000-4000-8000-000000000006' $$,
  '55000', null, 'sócios de UMP desativada são somente leitura');
reset role;

select * from finish();
rollback;
