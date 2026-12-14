-- Dados fictícios para desenvolvimento local (supabase db reset).
-- Nunca colocar dados reais de sócios aqui (LGPD).
-- Usuários de teste são criados por `npm run semear:local` (API de Auth), não aqui.

insert into public.umps (id, nome, igreja, cidade, codigo_ibge, status) values
  ('11111111-1111-4111-8111-111111111111', 'UMP Mandacaru', 'Igreja Presbiteriana do Mandacaru (fictício)', 'João Pessoa', '2507507', 'ativa'),
  ('22222222-2222-4222-8222-222222222222', 'UMP Cabedelo', 'Igreja Presbiteriana de Cabedelo (fictício)', 'Cabedelo', '2503209', 'ativa'),
  ('33333333-3333-4333-8333-333333333333', 'UMP Memorial', 'Igreja Presbiteriana Memorial (fictício)', 'João Pessoa', '2507507', 'desativada');
