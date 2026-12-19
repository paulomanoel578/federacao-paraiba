-- Fase 8: e-mails. Cada gatilho enfileira uma única vez; a fila só é lida pelo admin; só a service_role reserva.
begin;
select plan(29);

set local session_replication_role = replica;
delete from public.repasses;
delete from public.per_capita;
set local session_replication_role = origin;

insert into public.umps (id, nome, cidade, codigo_ibge, status) values
  ('aaaaaaaa-0000-4000-8000-00000000000a', 'UMP Teste A', 'João Pessoa', '2507507', 'ativa');

insert into auth.users (id, instance_id, aud, role, email) values
  ('a0000000-0000-4000-8000-000000000000', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'admin@pgtap.test'),
  ('a1000000-0000-4000-8000-000000000000', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'tes.a@pgtap.test'),
  ('a2000000-0000-4000-8000-000000000000', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'pres.a@pgtap.test'),
  ('a3000000-0000-4000-8000-000000000000', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'sec.a@pgtap.test'),
  ('a6000000-0000-4000-8000-000000000000', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'mesa@pgtap.test'),
  ('a8000000-0000-4000-8000-000000000000', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'tes.fed@pgtap.test'),
  ('a9000000-0000-4000-8000-000000000000', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'mesa.antiga@pgtap.test');
update public.perfis set status = 'ativo' where email like '%@pgtap.test';
insert into public.vinculos (perfil_id, ump_id, papel, inicio, fim) values
  ('a0000000-0000-4000-8000-000000000000', null, 'admin_federacao', '2026-01-01', null),
  ('a1000000-0000-4000-8000-000000000000', 'aaaaaaaa-0000-4000-8000-00000000000a', 'tesoureiro_ump', '2026-01-01', null),
  ('a2000000-0000-4000-8000-000000000000', 'aaaaaaaa-0000-4000-8000-00000000000a', 'presidente_ump', '2026-01-01', null),
  ('a3000000-0000-4000-8000-000000000000', 'aaaaaaaa-0000-4000-8000-00000000000a', 'secretario_ump', '2026-01-01', null),
  ('a6000000-0000-4000-8000-000000000000', null, 'mesa_federacao', '2026-01-01', null),
  ('a8000000-0000-4000-8000-000000000000', null, 'tesoureiro_federacao', '2026-01-01', null),
  ('a9000000-0000-4000-8000-000000000000', null, 'mesa_federacao', '2025-01-01', '2025-12-31');
insert into public.socios (ump_id, nome, data_nascimento, categoria, situacao, admitido_em) values
  ('aaaaaaaa-0000-4000-8000-00000000000a', 'Sócio Fictício', '2000-01-01', 'ativo', 'arrolado', '2020-01-01');

-- ---------------------------------------------------------------------------
-- Usuários
-- ---------------------------------------------------------------------------
select is((select count(*)::int from public.email_outbox where chave like 'usuario_alocado:a%-0000-4000-8000-000000000000'), 7,
  'cada conta ativada recebe o aviso de alocação');
insert into auth.users (id, instance_id, aud, role, email) values
  ('b1000000-0000-4000-8000-000000000000', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'novo@pgtap.test'),
  ('b2000000-0000-4000-8000-000000000000', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'recusado@pgtap.test');
select is((select destinatario from public.email_outbox
  where chave = 'usuario_pendente:b1000000-0000-4000-8000-000000000000:a0000000-0000-4000-8000-000000000000'),
  'admin@pgtap.test', 'novo pendente avisa o admin');
select is((select count(*)::int from public.email_outbox
  where chave like 'usuario_pendente:b1000000-0000-4000-8000-000000000000:a6%'), 0, 'mesa não recebe aviso de pendente');
update public.perfis set status = 'ativo' where id = 'b1000000-0000-4000-8000-000000000000';
update public.perfis set status = 'pendente' where id = 'b1000000-0000-4000-8000-000000000000';
update public.perfis set status = 'ativo' where id = 'b1000000-0000-4000-8000-000000000000';
select is((select count(*)::int from public.email_outbox where chave = 'usuario_alocado:b1000000-0000-4000-8000-000000000000'), 1,
  'alocado avisa uma única vez');
update public.perfis set status = 'bloqueado' where id = 'b2000000-0000-4000-8000-000000000000';
select is((select destinatario || ' ' || modelo from public.email_outbox where chave = 'usuario_recusado:b2000000-0000-4000-8000-000000000000'),
  'recusado@pgtap.test usuario_recusado', 'recusado avisa o próprio usuário');

-- ---------------------------------------------------------------------------
-- Envios
-- ---------------------------------------------------------------------------
set local role authenticated;
set local request.jwt.claims to '{"sub":"a3000000-0000-4000-8000-000000000000","role":"authenticated"}';
insert into storage.objects (bucket_id, name, metadata) values ('envios',
  'aaaaaaaa-0000-4000-8000-00000000000a/e1000000-0000-4000-8000-000000000001.pdf', '{"mimetype":"application/pdf","size":10}');
select public.registrar_envio('e1000000-0000-4000-8000-000000000001', 'aaaaaaaa-0000-4000-8000-00000000000a', 'oficio',
  'Ofício fictício', null, 'aaaaaaaa-0000-4000-8000-00000000000a/e1000000-0000-4000-8000-000000000001.pdf');
reset role;
select set_eq($$ select destinatario from public.email_outbox where chave like 'envio_novo:e1000000-0000-4000-8000-000000000001:a%' $$,
  array['admin@pgtap.test', 'mesa@pgtap.test'], 'envio avisa admin e mesa vigentes (não a mesa antiga)');
select is((select dados from public.email_outbox where chave like 'envio_novo:e1000000-0000-4000-8000-000000000001:a0%'),
  '{"ump": "UMP Teste A", "tipo": "oficio", "titulo": "Ofício fictício"}'::jsonb, 'dados mínimos do aviso');
set local role authenticated;
set local request.jwt.claims to '{"sub":"a6000000-0000-4000-8000-000000000000","role":"authenticated"}';
select public.responder_envio('e1000000-0000-4000-8000-000000000001', 'devolvido', 'Observação interna fictícia');
reset role;
select is((select destinatario || ' ' || (dados ->> 'status') from public.email_outbox
  where chave = 'envio_respondido:e1000000-0000-4000-8000-000000000001'), 'sec.a@pgtap.test devolvido', 'devolução avisa quem enviou');
select ok((select not (dados ? 'observacao') from public.email_outbox where chave = 'envio_respondido:e1000000-0000-4000-8000-000000000001'),
  'o e-mail não leva a observação, só o aviso');

-- ---------------------------------------------------------------------------
-- Repasses
-- ---------------------------------------------------------------------------
set local role authenticated;
set local request.jwt.claims to '{"sub":"a8000000-0000-4000-8000-000000000000","role":"authenticated"}';
select public.definir_per_capita(2026, 1500, '2026-03-31', '2026-04-30');
select public.congelar_per_capita(2026);
reset role;
set local role authenticated;
set local request.jwt.claims to '{"sub":"a1000000-0000-4000-8000-000000000000","role":"authenticated"}';
select public.abrir_exercicio('aaaaaaaa-0000-4000-8000-00000000000a', 2026, 0);
select public.registrar_repasse((select id from public.repasses where ump_id = 'aaaaaaaa-0000-4000-8000-00000000000a'), '2026-04-10', 'pix');
reset role;
select is((select count(*)::int from public.email_outbox where modelo = 'repasse_registrado'
  and destinatario = 'tes.fed@pgtap.test'), 1, 'repasse registrado avisa o tesoureiro da federação');
set local role authenticated;
set local request.jwt.claims to '{"sub":"a1000000-0000-4000-8000-000000000000","role":"authenticated"}';
select public.estornar_lancamento((select lancamento_id from public.repasses where ump_id = 'aaaaaaaa-0000-4000-8000-00000000000a'), 'valor errado');
select public.registrar_repasse((select id from public.repasses where ump_id = 'aaaaaaaa-0000-4000-8000-00000000000a'), '2026-04-11', 'pix');
reset role;
select is((select count(*)::int from public.email_outbox where modelo = 'repasse_registrado'
  and destinatario = 'tes.fed@pgtap.test'), 2, 'novo registro depois do estorno gera novo aviso');
set local role authenticated;
set local request.jwt.claims to '{"sub":"a8000000-0000-4000-8000-000000000000","role":"authenticated"}';
select public.confirmar_repasse((select id from public.repasses where ump_id = 'aaaaaaaa-0000-4000-8000-00000000000a'));
reset role;
select is((select string_agg(destinatario, ',') from public.email_outbox where modelo = 'repasse_confirmado'
  and dados ->> 'ump' = 'UMP Teste A'), 'tes.a@pgtap.test', 'confirmação avisa o tesoureiro da UMP');

-- ---------------------------------------------------------------------------
-- Lembretes do per capita
-- ---------------------------------------------------------------------------
insert into public.per_capita (ano, valor_centavos, data_corte, prazo, congelado_em)
  values (2027, 1500, privado.hoje() - 1, privado.hoje() + 10, now());
insert into public.repasses (ump_id, ano, qtd_ativos, valor_devido_centavos) values ('aaaaaaaa-0000-4000-8000-00000000000a', 2027, 1, 1500);
select privado.lembrar_per_capita();
select privado.lembrar_per_capita();
select set_eq($$ select destinatario from public.email_outbox where chave like 'per_capita_prazo:2027:aaaaaaaa-%:15:%' $$,
  array['tes.a@pgtap.test', 'pres.a@pgtap.test'], 'marco de 15 dias: tesoureiro e presidente, uma vez');
select is((select count(*)::int from public.email_outbox where chave like 'per_capita_prazo:2027:aaaaaaaa-%'), 2,
  'rodar de novo no mesmo dia não repete');
update public.per_capita set prazo = privado.hoje() + 2 where ano = 2027;
select privado.lembrar_per_capita();
select is((select count(*)::int from public.email_outbox where chave like 'per_capita_prazo:2027:aaaaaaaa-%:3:%'), 2,
  'marco de 3 dias');
update public.per_capita set prazo = privado.hoje() + 30 where ano = 2027;
delete from public.email_outbox where chave like 'per_capita_prazo:2027:%';
select is(privado.lembrar_per_capita() >= 0 and not exists (select 1 from public.email_outbox where chave like 'per_capita_prazo:2027:%'),
  true, 'fora da janela não avisa');

-- ---------------------------------------------------------------------------
-- Acesso à fila
-- ---------------------------------------------------------------------------
set local role authenticated;
set local request.jwt.claims to '{"sub":"a0000000-0000-4000-8000-000000000000","role":"authenticated"}';
select ok((select count(*) from public.email_outbox) > 0, 'admin lê a situação da fila');
select throws_ok($$ select dados from public.email_outbox $$, '42501', null, 'nem o admin lê os dados dos avisos');
select throws_ok($$ select * from public.reservar_emails(1) $$, '42501', null, 'usuário não reserva e-mails');
select throws_ok($$ select public.concluir_email(gen_random_uuid(), 'enviado') $$, '42501', null, 'usuário não conclui e-mails');
reset role;
set local role authenticated;
set local request.jwt.claims to '{"sub":"a3000000-0000-4000-8000-000000000000","role":"authenticated"}';
select is((select count(*)::int from public.email_outbox), 0, 'secretário não vê a fila');
select throws_ok($$ select public.reenviar_email(gen_random_uuid()) $$, '42501', null, 'secretário não reenvia');
reset role;
set local role anon;
set local request.jwt.claims to '{"role":"anon"}';
select throws_ok($$ select id from public.email_outbox $$, '42501', null, 'anônimo não lê a fila');
reset role;

-- ---------------------------------------------------------------------------
-- Reserva, novas tentativas e cota
-- ---------------------------------------------------------------------------
update public.email_outbox set proxima_tentativa = now() + interval '1 day' where status = 'pendente';
insert into public.email_outbox (chave, destinatario, modelo) values ('teste:fila', 'fila@pgtap.test', 'usuario_alocado');
set local role service_role;
select is((select count(*)::int from public.reservar_emails(10)), 1, 'reserva só o que está na hora');
select is((select count(*)::int from public.reservar_emails(10)), 0, 'o reservado não é reservado de novo');
select public.concluir_email((select id from public.email_outbox where chave = 'teste:fila'), 'limite');
reset role;
select is((select status::text || ' ' || tentativas || ' ' || (proxima_tentativa at time zone 'America/Fortaleza')::text
  from public.email_outbox where chave = 'teste:fila'),
  'pendente 0 ' || (privado.hoje() + 1)::text || ' 08:00:00', 'cota atingida: volta às 8h do dia seguinte, sem contar tentativa');
update public.email_outbox set tentativas = 4, proxima_tentativa = now() where chave = 'teste:fila';
set local role service_role;
select count(*) from public.reservar_emails(10);
select public.concluir_email((select id from public.email_outbox where chave = 'teste:fila'), 'erro', 'falha fictícia');
reset role;
select is((select status::text || ' ' || tentativas from public.email_outbox where chave = 'teste:fila'), 'falhou 5',
  'na quinta tentativa, falhou');
select set_config('teste.fila', (select id::text from public.email_outbox where chave = 'teste:fila'), true);
set local role authenticated;
set local request.jwt.claims to '{"sub":"a0000000-0000-4000-8000-000000000000","role":"authenticated"}';
select lives_ok($$ select public.reenviar_email(current_setting('teste.fila')::uuid) $$,
  'admin devolve à fila');
reset role;
select is((select status::text || ' ' || tentativas from public.email_outbox where chave = 'teste:fila'), 'pendente 0',
  'volta pendente, com tentativas zeradas');

select * from finish();
rollback;
