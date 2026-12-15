-- Fase 4: tesouraria. Numeração, estorno, fechamento e reabertura, isolamento entre UMPs,
-- papéis (quem pode e quem não pode), comprovantes no Storage e totais da federação.
begin;
select plan(54);

insert into public.umps (id, nome, cidade, codigo_ibge, status) values
  ('aaaaaaaa-0000-4000-8000-00000000000a', 'UMP Teste A', 'João Pessoa', '2507507', 'ativa'),
  ('bbbbbbbb-0000-4000-8000-00000000000b', 'UMP Teste B', 'Cabedelo', '2503209', 'ativa');

insert into auth.users (id, instance_id, aud, role, email) values
  ('a0000000-0000-4000-8000-000000000000', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'admin@pgtap.test'),
  ('a1000000-0000-4000-8000-000000000000', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'tes.a@pgtap.test'),
  ('a2000000-0000-4000-8000-000000000000', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'pres.a@pgtap.test'),
  ('a3000000-0000-4000-8000-000000000000', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'sec.a@pgtap.test'),
  ('a4000000-0000-4000-8000-000000000000', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'socio.a@pgtap.test'),
  ('a5000000-0000-4000-8000-000000000000', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'tes.b@pgtap.test'),
  ('a6000000-0000-4000-8000-000000000000', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'mesa@pgtap.test'),
  ('a7000000-0000-4000-8000-000000000000', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'pendente@pgtap.test');
update public.perfis set status = 'ativo' where email like '%@pgtap.test' and email <> 'pendente@pgtap.test';
insert into public.vinculos (perfil_id, ump_id, papel, inicio) values
  ('a0000000-0000-4000-8000-000000000000', null, 'admin_federacao', '2026-01-01'),
  ('a1000000-0000-4000-8000-000000000000', 'aaaaaaaa-0000-4000-8000-00000000000a', 'tesoureiro_ump', '2025-01-01'),
  ('a2000000-0000-4000-8000-000000000000', 'aaaaaaaa-0000-4000-8000-00000000000a', 'presidente_ump', '2026-01-01'),
  ('a3000000-0000-4000-8000-000000000000', 'aaaaaaaa-0000-4000-8000-00000000000a', 'secretario_ump', '2026-01-01'),
  ('a4000000-0000-4000-8000-000000000000', 'aaaaaaaa-0000-4000-8000-00000000000a', 'socio', '2026-01-01'),
  ('a5000000-0000-4000-8000-000000000000', 'bbbbbbbb-0000-4000-8000-00000000000b', 'tesoureiro_ump', '2026-01-01'),
  ('a6000000-0000-4000-8000-000000000000', null, 'mesa_federacao', '2026-01-01');
insert into public.socios (id, ump_id, nome, data_nascimento, admitido_em) values
  ('50000000-0000-4000-8000-00000000000b', 'bbbbbbbb-0000-4000-8000-00000000000b', 'Sócio B Fictício', '2001-05-05', '2021-01-01');

-- 1-2: código do lançamento
select is(privado.codigo_lancamento(2026, 100), '6100', 'sequência passa de 99 para 6100');
select is(privado.codigo_lancamento(2030, 5), '005', '2030: último dígito 0');

-- Tesoureiro B: abre 2026 e lança (para testar o isolamento)
set local role authenticated;
set local request.jwt.claims to '{"sub":"a5000000-0000-4000-8000-000000000000","role":"authenticated"}';
select lives_ok($$ select public.abrir_exercicio('bbbbbbbb-0000-4000-8000-00000000000b', 2026, 0) $$, 'tesoureiro B abre 2026');
select is((select codigo from public.registrar_lancamento('bbbbbbbb-0000-4000-8000-00000000000b', '2026-11-01', 'entrada',
  (select id from public.categorias where ump_id is null and nome = 'Ofertas'), 'Oferta fictícia B', 700, 'pix')),
  '601', 'cada UMP tem sua própria sequência (B começa em 601)');
reset role;

-- Tesoureiro A
set local role authenticated;
set local request.jwt.claims to '{"sub":"a1000000-0000-4000-8000-000000000000","role":"authenticated"}';
select lives_ok($$ select public.abrir_exercicio('aaaaaaaa-0000-4000-8000-00000000000a', 2025, 10000) $$, 'abre 2025 com saldo inicial');
select is((select codigo from public.registrar_lancamento('aaaaaaaa-0000-4000-8000-00000000000a', '2025-06-10', 'entrada',
  (select id from public.categorias where ump_id is null and nome = 'Ofertas'), 'Oferta de junho', 5000, 'dinheiro')),
  '501', '2025 começa em 501');
select throws_ok($$ select public.abrir_exercicio('aaaaaaaa-0000-4000-8000-00000000000a', 2026) $$,
  '55000', null, 'sem saldo informado, exige o ano anterior fechado');
select lives_ok($$ select public.fechar_exercicio('aaaaaaaa-0000-4000-8000-00000000000a', 2025) $$, 'tesoureiro fecha 2025');
select throws_ok($$ select public.registrar_lancamento('aaaaaaaa-0000-4000-8000-00000000000a', '2025-07-01', 'entrada',
  (select id from public.categorias where ump_id is null and nome = 'Ofertas'), 'Tardio', 100, 'pix') $$,
  '55000', null, 'ano fechado não aceita lançamento');
select throws_ok($$ select public.fechar_exercicio('aaaaaaaa-0000-4000-8000-00000000000a', 2025) $$,
  '55000', null, 'não fecha duas vezes');
select is((select saldo_inicial_centavos from public.abrir_exercicio('aaaaaaaa-0000-4000-8000-00000000000a', 2026)),
  15000::bigint, '2026 herda o saldo final de 2025');
select throws_ok($$ select public.abrir_exercicio('aaaaaaaa-0000-4000-8000-00000000000a', 2026, 0) $$,
  '23505', null, 'um exercício por ano');
select throws_ok($$ select public.abrir_exercicio('aaaaaaaa-0000-4000-8000-00000000000a', 2099, 0) $$,
  '22023', null, 'não abre ano futuro');
select is((select codigo from public.registrar_lancamento('aaaaaaaa-0000-4000-8000-00000000000a', '2026-12-01', 'entrada',
  (select id from public.categorias where ump_id is null and nome = 'Ofertas'), 'Oferta de dezembro', 3000, 'pix')),
  '601', 'primeiro de 2026 é 601');
select is((select codigo from public.registrar_lancamento('aaaaaaaa-0000-4000-8000-00000000000a', '2026-12-02', 'saida',
  (select id from public.categorias where ump_id is null and nome = 'Material'), 'Material fictício', 2000, 'dinheiro')),
  '602', 'entrada e saída compartilham a sequência');
select throws_ok($$ select public.registrar_lancamento('aaaaaaaa-0000-4000-8000-00000000000a', '2026-12-02', 'entrada',
  (select id from public.categorias where ump_id is null and nome = 'Material'), 'Errado', 100, 'pix') $$,
  '22023', null, 'categoria de saída não serve para entrada');
select throws_ok($$ select public.registrar_lancamento('aaaaaaaa-0000-4000-8000-00000000000a', '2026-12-02', 'entrada',
  (select id from public.categorias where ump_id is null and nome = 'Ofertas'), 'Errado', 100, 'pix',
  '50000000-0000-4000-8000-00000000000b') $$,
  '22023', null, 'sócio de outra UMP recusado');
select throws_ok($$ select public.registrar_lancamento('aaaaaaaa-0000-4000-8000-00000000000a', current_date + 400, 'entrada',
  (select id from public.categorias where ump_id is null and nome = 'Ofertas'), 'Futuro', 100, 'pix') $$,
  '22023', null, 'data no futuro recusada');
select throws_ok($$ select public.registrar_lancamento('aaaaaaaa-0000-4000-8000-00000000000a', '2026-12-02', 'entrada',
  (select id from public.categorias where ump_id is null and nome = 'Ofertas'), 'Zero', 0, 'pix') $$,
  '23514', null, 'valor precisa ser maior que zero');
select throws_ok($$ insert into public.lancamentos (ump_id, ano, numero, codigo, tipo, categoria_id, descricao, valor_centavos, data, forma_pagamento)
  values ('aaaaaaaa-0000-4000-8000-00000000000a', 2026, 50, '650', 'entrada',
    (select id from public.categorias where ump_id is null and nome = 'Ofertas'), 'Direto', 100, '2026-12-01', 'pix') $$,
  '42501', null, 'cliente não grava lançamento direto');
select throws_ok($$ update public.lancamentos set valor_centavos = 1 $$, '42501', null, 'cliente não altera lançamento');
select throws_ok($$ delete from public.lancamentos $$, '42501', null, 'cliente não apaga lançamento');
select throws_ok($$ update public.exercicios set ultimo_numero = 0 $$, '42501', null, 'cliente não mexe na numeração');
-- Estorno
select is((select codigo || ' ' || tipo from public.estornar_lancamento(
  (select id from public.lancamentos where ump_id = 'aaaaaaaa-0000-4000-8000-00000000000a' and codigo = '601'), 'lançado em dobro')),
  '603 saida', 'estorno de entrada vira saída com número novo');
select throws_ok($$ select public.estornar_lancamento(
  (select id from public.lancamentos where ump_id = 'aaaaaaaa-0000-4000-8000-00000000000a' and codigo = '601'), 'de novo') $$,
  '55000', null, 'não estorna duas vezes');
select throws_ok($$ select public.estornar_lancamento(
  (select id from public.lancamentos where ump_id = 'aaaaaaaa-0000-4000-8000-00000000000a' and codigo = '603'), 'estorno do estorno') $$,
  '55000', null, 'estorno não se estorna');
select throws_ok($$ select public.estornar_lancamento(
  (select id from public.lancamentos where ump_id = 'aaaaaaaa-0000-4000-8000-00000000000a' and codigo = '602'), '') $$,
  '22023', null, 'estorno exige motivo');
select is((select saldo_centavos from public.resumo_tesouraria('aaaaaaaa-0000-4000-8000-00000000000a', 2026)),
  13000::bigint, 'saldo = inicial + entradas - saídas, com estornos (15000 + 3000 - 2000 - 3000)');
select throws_ok($$ select public.definir_saldo_inicial('aaaaaaaa-0000-4000-8000-00000000000a', 2026, 1) $$,
  '55000', null, 'saldo inicial não muda depois de haver lançamentos');
-- Isolamento
select is((select count(*)::int from public.lancamentos where ump_id = 'bbbbbbbb-0000-4000-8000-00000000000b'), 0,
  'tesoureiro A não lê lançamentos da UMP B');
select throws_ok($$ select public.registrar_lancamento('bbbbbbbb-0000-4000-8000-00000000000b', '2026-12-01', 'entrada',
  (select id from public.categorias where ump_id is null and nome = 'Ofertas'), 'Intruso', 100, 'pix') $$,
  '42501', null, 'tesoureiro A não lança na UMP B');
select throws_ok($$ select * from public.resumo_tesouraria('bbbbbbbb-0000-4000-8000-00000000000b', 2026) $$,
  '42501', null, 'tesoureiro A não vê o resumo da UMP B');
-- Comprovantes
select lives_ok($$ insert into storage.objects (bucket_id, name, metadata)
  values ('comprovantes', 'aaaaaaaa-0000-4000-8000-00000000000a/2026/601.pdf', '{"mimetype":"application/pdf","size":1234}') $$,
  'tesoureiro envia o comprovante 601.pdf');
select throws_ok($$ insert into storage.objects (bucket_id, name, metadata)
  values ('comprovantes', 'bbbbbbbb-0000-4000-8000-00000000000b/2026/601.pdf', '{"mimetype":"application/pdf","size":1}') $$,
  '42501', null, 'tesoureiro A não envia para a pasta da UMP B');
select throws_ok($$ insert into storage.objects (bucket_id, name, metadata)
  values ('comprovantes', 'aaaaaaaa-0000-4000-8000-00000000000a/2026/699.pdf', '{"mimetype":"application/pdf","size":1}') $$,
  '42501', null, 'não envia comprovante de lançamento inexistente');
select is((select mime || ' ' || tamanho_bytes || ' ' || ordem from public.registrar_comprovante(
  (select id from public.lancamentos where ump_id = 'aaaaaaaa-0000-4000-8000-00000000000a' and codigo = '601'),
  'aaaaaaaa-0000-4000-8000-00000000000a/2026/601.pdf')),
  'application/pdf 1234 1', 'tipo e tamanho vêm do servidor');
select throws_ok($$ select public.registrar_comprovante(
  (select id from public.lancamentos where ump_id = 'aaaaaaaa-0000-4000-8000-00000000000a' and codigo = '602'),
  'aaaaaaaa-0000-4000-8000-00000000000a/2026/601.pdf') $$,
  '22023', null, 'comprovante não se liga a outro lançamento');
reset role;

-- Presidente A: só lê
set local role authenticated;
set local request.jwt.claims to '{"sub":"a2000000-0000-4000-8000-000000000000","role":"authenticated"}';
select is((select count(*)::int from public.lancamentos), 4, 'presidente lê os lançamentos da própria UMP');
select is((select count(*)::int from storage.objects where bucket_id = 'comprovantes'), 1, 'presidente vê o comprovante');
select throws_ok($$ select public.registrar_lancamento('aaaaaaaa-0000-4000-8000-00000000000a', '2026-12-01', 'entrada',
  (select id from public.categorias where ump_id is null and nome = 'Ofertas'), 'Presidente', 100, 'pix') $$,
  '42501', null, 'presidente não lança');
select throws_ok($$ select public.fechar_exercicio('aaaaaaaa-0000-4000-8000-00000000000a', 2026) $$,
  '42501', null, 'presidente não fecha o ano');
reset role;

-- Secretário, sócio, pendente e anônimo: nada
set local role authenticated;
set local request.jwt.claims to '{"sub":"a3000000-0000-4000-8000-000000000000","role":"authenticated"}';
select is((select count(*)::int from public.lancamentos) + (select count(*)::int from public.exercicios), 0,
  'secretário não lê a tesouraria');
select throws_ok($$ select * from public.resumo_tesouraria('aaaaaaaa-0000-4000-8000-00000000000a', 2026) $$,
  '42501', null, 'secretário não vê o resumo');
set local request.jwt.claims to '{"sub":"a4000000-0000-4000-8000-000000000000","role":"authenticated"}';
select is((select count(*)::int from public.lancamentos) + (select count(*)::int from storage.objects where bucket_id = 'comprovantes'),
  0, 'sócio não lê lançamentos nem comprovantes');
set local request.jwt.claims to '{"sub":"a7000000-0000-4000-8000-000000000000","role":"authenticated"}';
select is((select count(*)::int from public.lancamentos), 0, 'pendente não lê lançamentos');
reset role;
set local role anon;
set local request.jwt.claims to '{"role":"anon"}';
select throws_ok($$ select count(*) from public.lancamentos $$, '42501', null, 'anônimo não lê lançamentos');
reset role;

-- Mesa da federação: só totais
set local role authenticated;
set local request.jwt.claims to '{"sub":"a6000000-0000-4000-8000-000000000000","role":"authenticated"}';
select is((select count(*)::int from public.lancamentos), 0, 'mesa não lê lançamentos');
select is((select saldo_centavos from public.totais_tesouraria(2026) where ump_id = 'aaaaaaaa-0000-4000-8000-00000000000a'),
  13000::bigint, 'mesa vê o saldo total da UMP');
select throws_ok($$ select public.reabrir_exercicio('aaaaaaaa-0000-4000-8000-00000000000a', 2025, 'quero') $$,
  '42501', null, 'mesa não reabre exercício');
reset role;

-- Admin: reabre com motivo
set local role authenticated;
set local request.jwt.claims to '{"sub":"a0000000-0000-4000-8000-000000000000","role":"authenticated"}';
select throws_ok($$ select public.reabrir_exercicio('aaaaaaaa-0000-4000-8000-00000000000a', 2025, '') $$,
  '22023', null, 'reabertura exige motivo');
select lives_ok($$ select public.reabrir_exercicio('aaaaaaaa-0000-4000-8000-00000000000a', 2025, 'comprovante esquecido') $$,
  'admin reabre 2025');
reset role;

-- Tesoureiro A lança no ano reaberto; a numeração continua
set local role authenticated;
set local request.jwt.claims to '{"sub":"a1000000-0000-4000-8000-000000000000","role":"authenticated"}';
select is((select codigo from public.registrar_lancamento('aaaaaaaa-0000-4000-8000-00000000000a', '2025-12-20', 'entrada',
  (select id from public.categorias where ump_id is null and nome = 'Doações'), 'Doação esquecida', 100, 'pix')),
  '502', 'ano reaberto continua a numeração');
select ok((select count(*) from public.auditoria where tabela = 'lancamentos') = 5,
  'tesoureiro lê a auditoria dos lançamentos da própria UMP (e só dela)');
reset role;

-- UMP desativada: somente leitura
update public.umps set status = 'desativada' where id = 'bbbbbbbb-0000-4000-8000-00000000000b';
set local role authenticated;
set local request.jwt.claims to '{"sub":"a5000000-0000-4000-8000-000000000000","role":"authenticated"}';
select throws_ok($$ select public.registrar_lancamento('bbbbbbbb-0000-4000-8000-00000000000b', '2026-12-01', 'entrada',
  (select id from public.categorias where ump_id is null and nome = 'Ofertas'), 'Desativada', 100, 'pix') $$,
  '55000', null, 'UMP desativada não lança');
reset role;

select * from finish();
rollback;
