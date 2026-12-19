-- Fase 5: contribuições e per capita. Configuração, geração idempotente, baixa gerando entrada, isenção,
-- estorno reabrindo cobrança e repasse, congelamento na data de corte, papéis e isolamento entre UMPs.
begin;
select plan(75);

-- O per capita é global por ano: começa sem o que os e2e locais tenham criado (tudo volta no rollback).
set local session_replication_role = replica;
delete from public.repasses;
delete from public.per_capita;
set local session_replication_role = origin;

insert into public.umps (id, nome, cidade, codigo_ibge, status) values
  ('aaaaaaaa-0000-4000-8000-00000000000a', 'UMP Teste A', 'João Pessoa', '2507507', 'ativa'),
  ('bbbbbbbb-0000-4000-8000-00000000000b', 'UMP Teste B', 'Cabedelo', '2503209', 'ativa'),
  ('cccccccc-0000-4000-8000-00000000000c', 'UMP Teste C', 'Santa Rita', '2513703', 'ativa');

insert into auth.users (id, instance_id, aud, role, email) values
  ('a0000000-0000-4000-8000-000000000000', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'admin@pgtap.test'),
  ('a1000000-0000-4000-8000-000000000000', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'tes.a@pgtap.test'),
  ('a2000000-0000-4000-8000-000000000000', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'pres.a@pgtap.test'),
  ('a3000000-0000-4000-8000-000000000000', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'sec.a@pgtap.test'),
  ('a4000000-0000-4000-8000-000000000000', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'socio.a@pgtap.test'),
  ('a5000000-0000-4000-8000-000000000000', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'tes.b@pgtap.test'),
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
  ('a5000000-0000-4000-8000-000000000000', 'bbbbbbbb-0000-4000-8000-00000000000b', 'tesoureiro_ump', '2026-01-01'),
  ('a6000000-0000-4000-8000-000000000000', null, 'mesa_federacao', '2026-01-01'),
  ('a8000000-0000-4000-8000-000000000000', null, 'tesoureiro_federacao', '2026-01-01');

-- Sócios fictícios da UMP A:
--   S1 ativo (conta ligada ao sócio a4), S2 cooperador, S3 ativo desligado em 30/06 (conta no per capita
--   com corte em 31/03, mas não recebe cobrança), S4 ativo admitido depois do corte.
insert into public.socios (id, ump_id, perfil_id, nome, data_nascimento, categoria, situacao, admitido_em, desligado_em) values
  ('51000000-0000-4000-8000-00000000000a', 'aaaaaaaa-0000-4000-8000-00000000000a', 'a4000000-0000-4000-8000-000000000000',
    'Sócio Um Fictício', '2000-01-01', 'ativo', 'arrolado', '2020-01-01', null),
  ('52000000-0000-4000-8000-00000000000a', 'aaaaaaaa-0000-4000-8000-00000000000a', null,
    'Sócio Dois Fictício', '2000-02-02', 'cooperador', 'arrolado', '2020-01-01', null),
  ('53000000-0000-4000-8000-00000000000a', 'aaaaaaaa-0000-4000-8000-00000000000a', null,
    'Sócio Três Fictício', '2000-03-03', 'ativo', 'desligado', '2020-01-01', '2026-06-30'),
  ('54000000-0000-4000-8000-00000000000a', 'aaaaaaaa-0000-4000-8000-00000000000a', null,
    'Sócio Quatro Fictício', '2000-04-04', 'ativo', 'arrolado', '2026-05-10', null),
  ('50000000-0000-4000-8000-00000000000b', 'bbbbbbbb-0000-4000-8000-00000000000b', null,
    'Sócio B Fictício', '2001-05-05', 'ativo', 'arrolado', '2021-01-01', null),
  ('50000000-0000-4000-8000-00000000000c', 'cccccccc-0000-4000-8000-00000000000c', null,
    'Sócio C Fictício', '2001-06-06', 'ativo', 'arrolado', '2021-01-01', null);
update public.umps set status = 'desativada' where id = 'cccccccc-0000-4000-8000-00000000000c';

-- Tesoureiro B: configura e gera (para testar o isolamento)
set local role authenticated;
set local request.jwt.claims to '{"sub":"a5000000-0000-4000-8000-000000000000","role":"authenticated"}';
select lives_ok($$ select public.definir_contribuicao('bbbbbbbb-0000-4000-8000-00000000000b', 'mensal', 500, true, '2026-12-01') $$,
  'tesoureiro B define a mensalidade');
select is(public.gerar_cobrancas('bbbbbbbb-0000-4000-8000-00000000000b', '2026-12-01'), 1, 'tesoureiro B gera a cobrança do seu sócio');
reset role;

-- Tesoureiro A: contribuições
set local role authenticated;
set local request.jwt.claims to '{"sub":"a1000000-0000-4000-8000-000000000000","role":"authenticated"}';
select throws_ok($$ select public.gerar_cobrancas('aaaaaaaa-0000-4000-8000-00000000000a', '2026-12-01') $$,
  '55000', null, 'sem contribuição definida não gera cobrança');
select throws_ok($$ select public.definir_contribuicao('aaaaaaaa-0000-4000-8000-00000000000a', 'anual', 1000, true, '2026-07-01') $$,
  '22023', null, 'anuidade vale a partir de janeiro');
select throws_ok($$ select public.definir_contribuicao('aaaaaaaa-0000-4000-8000-00000000000a', 'mensal', 1000, true, '2026-12-15') $$,
  '22023', null, 'vigência começa no dia 1º');
select throws_ok($$ select public.definir_contribuicao('aaaaaaaa-0000-4000-8000-00000000000a', 'mensal', 0, true, '2026-12-01') $$,
  '22023', null, 'valor precisa ser maior que zero');
select is((select valor_centavos from public.definir_contribuicao('aaaaaaaa-0000-4000-8000-00000000000a', 'mensal', 900, true, '2026-12-01')),
  900::bigint, 'tesoureiro A define a mensalidade');
select is((select valor_centavos from public.definir_contribuicao('aaaaaaaa-0000-4000-8000-00000000000a', 'mensal', 1000, true, '2026-12-01')),
  1000::bigint, 'antes de gerar, a mesma vigência pode ser corrigida');
select is((select count(*)::int from public.config_contribuicao where ump_id = 'aaaaaaaa-0000-4000-8000-00000000000a'), 1,
  'a correção não duplica a vigência');
select throws_ok($$ select public.gerar_cobrancas('aaaaaaaa-0000-4000-8000-00000000000a', '2026-11-01') $$,
  '55000', null, 'a contribuição vale dali em diante (novembro não tem configuração)');
select throws_ok($$ select public.gerar_cobrancas('aaaaaaaa-0000-4000-8000-00000000000a', '2099-01-01') $$,
  '22023', null, 'não gera competência futura');
select throws_ok($$ select public.gerar_cobrancas('aaaaaaaa-0000-4000-8000-00000000000a', '2026-12-10') $$,
  '22023', null, 'competência é o primeiro dia do mês');
select is(public.gerar_cobrancas('aaaaaaaa-0000-4000-8000-00000000000a', '2026-12-01'), 3,
  'gera para ativos e cooperadores arrolados (o desligado fica de fora)');
select is(public.gerar_cobrancas('aaaaaaaa-0000-4000-8000-00000000000a', '2026-12-01'), 0, 'gerar de novo não duplica');
select is((select count(*)::int from public.cobrancas where socio_id = '53000000-0000-4000-8000-00000000000a'), 0,
  'sócio desligado não recebe cobrança');
select throws_ok($$ select public.definir_contribuicao('aaaaaaaa-0000-4000-8000-00000000000a', 'mensal', 2000, true, '2026-12-01') $$,
  '55000', null, 'não muda competência que já tem cobrança');
select throws_ok($$ select public.baixar_cobranca(
  (select id from public.cobrancas where socio_id = '51000000-0000-4000-8000-00000000000a'), '2026-12-05', 'pix') $$,
  '55000', null, 'sem exercício aberto não dá baixa');
select lives_ok($$ select public.abrir_exercicio('aaaaaaaa-0000-4000-8000-00000000000a', 2026, 0) $$, 'abre 2026');
select is((select codigo || ' ' || tipo || ' ' || valor_centavos from public.baixar_cobranca(
  (select id from public.cobrancas where socio_id = '51000000-0000-4000-8000-00000000000a'), '2026-12-05', 'pix')),
  '601 entrada 1000', 'baixa cria a entrada 601 com o valor da cobrança');
select is((select c.status::text || ' ' || l.codigo from public.cobrancas c join public.lancamentos l on l.id = c.lancamento_id
  where c.socio_id = '51000000-0000-4000-8000-00000000000a'), 'paga 601', 'cobrança fica paga e ligada ao lançamento');
select is((select l.cobranca_id = c.id and l.socio_id = c.socio_id
  and l.categoria_id = (select id from public.categorias where ump_id is null and nome = 'Contribuições dos sócios')
  from public.cobrancas c join public.lancamentos l on l.id = c.lancamento_id
  where c.socio_id = '51000000-0000-4000-8000-00000000000a'), true, 'entrada na categoria de contribuições, com sócio e cobrança');
select throws_ok($$ select public.baixar_cobranca(
  (select id from public.cobrancas where socio_id = '51000000-0000-4000-8000-00000000000a'), '2026-12-05', 'pix') $$,
  '55000', null, 'não dá baixa duas vezes');
select throws_ok($$ select public.baixar_cobranca(
  (select id from public.cobrancas where socio_id = '52000000-0000-4000-8000-00000000000a'), current_date + 400, 'pix') $$,
  '22023', null, 'data de pagamento no futuro recusada');
select throws_ok($$ select public.isentar_cobranca(
  (select id from public.cobrancas where socio_id = '52000000-0000-4000-8000-00000000000a'), '') $$,
  '22023', null, 'isenção exige motivo');
select is((select status::text from public.isentar_cobranca(
  (select id from public.cobrancas where socio_id = '52000000-0000-4000-8000-00000000000a'), 'decisão da diretoria')),
  'isenta', 'tesoureiro isenta a cobrança');
select throws_ok($$ select public.baixar_cobranca(
  (select id from public.cobrancas where socio_id = '52000000-0000-4000-8000-00000000000a'), '2026-12-05', 'pix') $$,
  '55000', null, 'cobrança isenta não recebe baixa');
select is((select status::text from public.cancelar_isencao(
  (select id from public.cobrancas where socio_id = '52000000-0000-4000-8000-00000000000a'))),
  'pendente', 'isenção pode ser desfeita');
select is((select codigo from public.estornar_lancamento(
  (select id from public.lancamentos where ump_id = 'aaaaaaaa-0000-4000-8000-00000000000a' and codigo = '601'), 'pago em duplicidade')),
  '602', 'estorno da baixa recebe número novo');
select is((select status::text || coalesce(lancamento_id::text, '') from public.cobrancas
  where socio_id = '51000000-0000-4000-8000-00000000000a'), 'pendente', 'estornar a baixa reabre a cobrança');
select throws_ok($$ insert into public.cobrancas (ump_id, socio_id, competencia, modalidade, valor_centavos)
  values ('aaaaaaaa-0000-4000-8000-00000000000a', '54000000-0000-4000-8000-00000000000a', '2026-10-01', 'mensal', 1) $$,
  '42501', null, 'cliente não grava cobrança direto');
select throws_ok($$ update public.cobrancas set status = 'paga' $$, '42501', null, 'cliente não altera cobrança');
select throws_ok($$ insert into public.config_contribuicao (ump_id, modalidade, valor_centavos, vigente_desde)
  values ('aaaaaaaa-0000-4000-8000-00000000000a', 'mensal', 1, '2027-01-01') $$,
  '42501', null, 'cliente não grava a configuração direto');
-- Isolamento
select is((select count(*)::int from public.cobrancas where ump_id = 'bbbbbbbb-0000-4000-8000-00000000000b'), 0,
  'tesoureiro A não lê cobranças da UMP B');
select throws_ok($$ select public.gerar_cobrancas('bbbbbbbb-0000-4000-8000-00000000000b', '2026-12-01') $$,
  '42501', null, 'tesoureiro A não gera cobranças na UMP B');
select throws_ok($$ select public.isentar_cobranca(
  (select id from public.cobrancas where socio_id = '50000000-0000-4000-8000-00000000000b'), 'intruso') $$,
  '42501', null, 'tesoureiro A não isenta cobrança da UMP B (nem a enxerga)');
select throws_ok($$ select public.definir_per_capita(2026, 1500, '2026-03-31', '2026-04-30') $$,
  '42501', null, 'tesoureiro da UMP não define o per capita');
reset role;

-- Tesoureiro da federação: per capita
set local role authenticated;
set local request.jwt.claims to '{"sub":"a8000000-0000-4000-8000-000000000000","role":"authenticated"}';
select throws_ok($$ select public.definir_per_capita(2026, 1500, '2026-03-31', '2026-03-01') $$,
  '22023', null, 'prazo antes da data de corte recusado');
select lives_ok($$ select public.definir_per_capita(2026, 1500, '2026-03-31', '2026-04-30') $$, 'define o per capita de 2026');
select lives_ok($$ select public.definir_per_capita(2099, 1500, '2099-03-31', '2099-04-30') $$, 'define um ano futuro');
select throws_ok($$ select public.congelar_per_capita(2099) $$, '55000', null, 'não congela antes da data de corte');
select throws_ok($$ select public.congelar_per_capita(2030) $$, '55000', null, 'não congela ano sem per capita');
select lives_ok($$ select public.congelar_per_capita(2026) $$, 'congela 2026 depois da data de corte');
select is((select qtd_ativos || ' ' || valor_devido_centavos || ' ' || status from public.repasses
  where ump_id = 'aaaaaaaa-0000-4000-8000-00000000000a' and ano = 2026), '2 3000 pendente',
  'UMP A: ativos na data de corte (inclui o desligado depois, exclui cooperador e admitido depois)');
select is((select qtd_ativos || ' ' || valor_devido_centavos from public.repasses
  where ump_id = 'bbbbbbbb-0000-4000-8000-00000000000b' and ano = 2026), '1 1500', 'UMP B: 1 x 15,00');
select is((select count(*)::int from public.repasses where ump_id = 'cccccccc-0000-4000-8000-00000000000c'), 0,
  'UMP desativada não recebe repasse');
select throws_ok($$ select public.definir_per_capita(2026, 2000, '2026-03-31', '2026-04-30') $$,
  '55000', null, 'per capita congelado não muda');
select throws_ok($$ select public.congelar_per_capita(2026) $$, '55000', null, 'não congela duas vezes');
select throws_ok($$ select public.confirmar_repasse(
  (select id from public.repasses where ump_id = 'aaaaaaaa-0000-4000-8000-00000000000a')) $$,
  '55000', null, 'não confirma repasse que a UMP não registrou');
select is((select count(*)::int from public.cobrancas), 0, 'federação não lê cobranças');
reset role;

-- Tesoureiro A: repasse
set local role authenticated;
set local request.jwt.claims to '{"sub":"a1000000-0000-4000-8000-000000000000","role":"authenticated"}';
select is((select count(*)::int from public.repasses where ump_id <> 'aaaaaaaa-0000-4000-8000-00000000000a'), 0,
  'tesoureiro A só vê o repasse da própria UMP');
select is((select codigo || ' ' || tipo || ' ' || valor_centavos from public.registrar_repasse(
  (select id from public.repasses where ump_id = 'aaaaaaaa-0000-4000-8000-00000000000a'), '2026-04-10', 'pix')),
  '603 saida 3000', 'registrar o repasse cria a saída');
select throws_ok($$ select public.registrar_repasse(
  (select id from public.repasses where ump_id = 'aaaaaaaa-0000-4000-8000-00000000000a'), '2026-04-10', 'pix') $$,
  '55000', null, 'não registra duas vezes');
select is((select codigo from public.estornar_lancamento(
  (select id from public.lancamentos where ump_id = 'aaaaaaaa-0000-4000-8000-00000000000a' and codigo = '603'), 'valor errado')),
  '604', 'estorna o repasse registrado');
select is((select status::text from public.repasses where ump_id = 'aaaaaaaa-0000-4000-8000-00000000000a'), 'pendente',
  'estornar o repasse o devolve a pendente');
select is((select codigo from public.registrar_repasse(
  (select id from public.repasses where ump_id = 'aaaaaaaa-0000-4000-8000-00000000000a'), '2026-04-11', 'transferencia')),
  '605', 'registra de novo');
reset role;

set local role authenticated;
set local request.jwt.claims to '{"sub":"a5000000-0000-4000-8000-000000000000","role":"authenticated"}';
select throws_ok($$ select public.registrar_repasse(
  (select id from public.repasses where ump_id = 'aaaaaaaa-0000-4000-8000-00000000000a'), '2026-04-10', 'pix') $$,
  '42501', null, 'tesoureiro B não registra repasse da UMP A');
reset role;

-- Mesa: vê os repasses, não confirma
set local role authenticated;
set local request.jwt.claims to '{"sub":"a6000000-0000-4000-8000-000000000000","role":"authenticated"}';
select ok((select count(*) from public.repasses where ano = 2026) >= 2, 'mesa vê os repasses (totais por UMP)');
select throws_ok($$ select public.confirmar_repasse(
  (select id from public.repasses where ump_id = 'aaaaaaaa-0000-4000-8000-00000000000a')) $$,
  '42501', null, 'mesa não confirma repasse');
reset role;

set local role authenticated;
set local request.jwt.claims to '{"sub":"a8000000-0000-4000-8000-000000000000","role":"authenticated"}';
select is((select status::text from public.confirmar_repasse(
  (select id from public.repasses where ump_id = 'aaaaaaaa-0000-4000-8000-00000000000a'))), 'confirmado',
  'tesoureiro da federação confirma o recebimento');
reset role;

set local role authenticated;
set local request.jwt.claims to '{"sub":"a1000000-0000-4000-8000-000000000000","role":"authenticated"}';
select throws_ok($$ select public.estornar_lancamento(
  (select id from public.lancamentos where ump_id = 'aaaaaaaa-0000-4000-8000-00000000000a' and codigo = '605'), 'arrependido') $$,
  '55000', null, 'repasse confirmado não se estorna');
select is((select saldo_centavos from public.resumo_tesouraria('aaaaaaaa-0000-4000-8000-00000000000a', 2026)),
  -3000::bigint, 'saldo = 1000 - 1000 (estorno) - 3000 + 3000 (estorno) - 3000');
reset role;

-- Presidente A: só lê
set local role authenticated;
set local request.jwt.claims to '{"sub":"a2000000-0000-4000-8000-000000000000","role":"authenticated"}';
select is((select count(*)::int from public.cobrancas), 3, 'presidente lê as cobranças da própria UMP');
select throws_ok($$ select public.baixar_cobranca(
  (select id from public.cobrancas where socio_id = '51000000-0000-4000-8000-00000000000a'), '2026-12-05', 'pix') $$,
  '42501', null, 'presidente não dá baixa');
reset role;

-- Sócio: só a própria cobrança
set local role authenticated;
set local request.jwt.claims to '{"sub":"a4000000-0000-4000-8000-000000000000","role":"authenticated"}';
select is((select count(*)::int from public.cobrancas where socio_id = '51000000-0000-4000-8000-00000000000a'), 1,
  'sócio vê a própria cobrança');
select is((select count(*)::int from public.cobrancas where socio_id <> '51000000-0000-4000-8000-00000000000a')
  + (select count(*)::int from public.repasses) + (select count(*)::int from public.config_contribuicao), 0,
  'sócio não vê cobranças de outros, repasses nem configuração');
select ok((select count(*) from public.per_capita where ano = 2026) = 1, 'quem tem vínculo lê o per capita');
reset role;

-- Secretário, pendente e anônimo
set local role authenticated;
set local request.jwt.claims to '{"sub":"a3000000-0000-4000-8000-000000000000","role":"authenticated"}';
select is((select count(*)::int from public.cobrancas) + (select count(*)::int from public.repasses), 0,
  'secretário não lê cobranças nem repasses');
set local request.jwt.claims to '{"sub":"a7000000-0000-4000-8000-000000000000","role":"authenticated"}';
select is((select count(*)::int from public.per_capita) + (select count(*)::int from public.cobrancas), 0,
  'pendente não lê nada');
reset role;
set local role anon;
set local request.jwt.claims to '{"role":"anon"}';
select throws_ok($$ select count(*) from public.cobrancas $$, '42501', null, 'anônimo não lê cobranças');
reset role;

-- Ligar sócio a conta: admin (ou secretário, Fase 6); a conta precisa ser sócia da mesma UMP
set local role authenticated;
set local request.jwt.claims to '{"sub":"a1000000-0000-4000-8000-000000000000","role":"authenticated"}';
select throws_ok($$ select public.ligar_socio_conta('52000000-0000-4000-8000-00000000000a', 'a4000000-0000-4000-8000-000000000000') $$,
  '42501', null, 'tesoureiro não liga sócio a conta');
set local request.jwt.claims to '{"sub":"a0000000-0000-4000-8000-000000000000","role":"authenticated"}';
select throws_ok($$ select public.ligar_socio_conta('52000000-0000-4000-8000-00000000000a', 'a1000000-0000-4000-8000-000000000000') $$,
  '22023', null, 'conta sem vínculo de sócio na UMP é recusada');
select throws_ok($$ select public.ligar_socio_conta('50000000-0000-4000-8000-00000000000b', 'a4000000-0000-4000-8000-000000000000') $$,
  '22023', null, 'sócio de outra UMP é recusado');
select lives_ok($$ select public.ligar_socio_conta('51000000-0000-4000-8000-00000000000a', null) $$, 'admin desfaz a ligação');
reset role;

-- UMP desativada: somente leitura
update public.umps set status = 'desativada' where id = 'bbbbbbbb-0000-4000-8000-00000000000b';
set local role authenticated;
set local request.jwt.claims to '{"sub":"a5000000-0000-4000-8000-000000000000","role":"authenticated"}';
select throws_ok($$ select public.gerar_cobrancas('bbbbbbbb-0000-4000-8000-00000000000b', '2026-11-01') $$,
  '55000', null, 'UMP desativada não gera cobranças');
reset role;

select throws_ok($$ delete from public.cobrancas $$, '55000', null, 'cobrança não se apaga, nem pelo banco');

select * from finish();
rollback;
