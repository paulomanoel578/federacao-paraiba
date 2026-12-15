-- Dados fictícios para desenvolvimento local (supabase db reset).
-- Nunca colocar dados reais de sócios aqui (LGPD).
-- Usuários de teste são criados por `npm run semear:local` (API de Auth), não aqui.

insert into public.umps (id, nome, igreja, cidade, codigo_ibge, status) values
  ('11111111-1111-4111-8111-111111111111', 'UMP Mandacaru', 'Igreja Presbiteriana do Mandacaru (fictício)', 'João Pessoa', '2507507', 'ativa'),
  ('22222222-2222-4222-8222-222222222222', 'UMP Cabedelo', 'Igreja Presbiteriana de Cabedelo (fictício)', 'Cabedelo', '2503209', 'ativa'),
  ('33333333-3333-4333-8333-333333333333', 'UMP Memorial', 'Igreja Presbiteriana Memorial (fictício)', 'João Pessoa', '2507507', 'desativada');

-- Diretoria fictícia da federação (publicação com consentimento fictício, carimbado pelo trigger).
insert into public.diretorias (ump_id, nome, cargo, ordem, gestao_inicio, publicar) values
  (null, 'Pessoa Fictícia Um', 'Presidente', 1, '2026-01-01', true),
  (null, 'Pessoa Fictícia Dois', 'Vice-presidente', 2, '2026-01-01', true),
  (null, 'Pessoa Fictícia Três', 'Secretária executiva', 3, '2026-01-01', false);

-- Sócios FICTÍCIOS (Fase 3). Nomes inventados, sem telefone ou e-mail reais.
insert into public.socios (ump_id, nome, data_nascimento, categoria, situacao, admitido_em, desligado_em) values
  ('11111111-1111-4111-8111-111111111111', 'Ana Fictícia da Silva', '2001-12-05', 'ativo', 'arrolado', '2019-03-01', null),
  ('11111111-1111-4111-8111-111111111111', 'Bruno Fictício Souza', '1998-12-20', 'ativo', 'arrolado', '2016-02-01', null),
  ('11111111-1111-4111-8111-111111111111', 'Carla Fictícia Lima', '1984-06-11', 'cooperador', 'arrolado', '2010-05-01', null),
  ('11111111-1111-4111-8111-111111111111', 'Daniel Fictício Rocha', '2009-01-15', 'ativo', 'arrolado', '2024-08-01', null),
  ('11111111-1111-4111-8111-111111111111', 'Elisa Fictícia Melo', '1997-09-30', 'ativo', 'desligado', '2015-01-01', '2025-12-31'),
  ('22222222-2222-4222-8222-222222222222', 'Fábio Fictício Nunes', '2000-02-14', 'ativo', 'arrolado', '2020-01-01', null);
