-- De Olho Colatina — selo de presença GPS (15/12/2026)
-- Como usar: Supabase > SQL Editor > cole este arquivo > Run.
-- Idempotente: pode rodar mais de uma vez sem quebrar nada.
-- (Atualizado em 15/12/2026 à noite: quem já rodou a versão
-- anterior roda este de novo — só acrescenta as colunas novas.)
--
-- O que faz: guarda DE ONDE veio o ponto da demanda e ONDE a
-- pessoa estava quando capturou o GPS.
--   location_source = 'gps'  -> GPS capturado no registro: a pessoa
--                               esteve no local (selo de presença)
--   location_source = 'mapa' -> pino marcado/arrastado na mão, sem
--                               presença validada
--   location_source = null   -> registro antigo, origem desconhecida
-- gps_accuracy  = precisão do GPS em metros, quando houve GPS.
-- gps_latitude / gps_longitude = ponto capturado pelo GPS.
--
-- Regra do selo (no site): se o pino final foi corrigido perto do
-- ponto capturado (até 150 m), o selo continua como "Registrado no
-- local (GPS) · ponto ajustado". Arrastado pra longe, sem selo —
-- presença falsa não se valida.
--
-- Honestidade: demandas antigas ficam null de propósito, inclusive
-- a que perdeu o selo ao arrastar antes desta regra (o ponto GPS
-- dela não foi gravado, então não há como provar depois). Sem
-- origem gravada, nenhum selo é exibido. O site já degrada sozinho
-- enquanto este SQL não roda: registra normal, só sem o selo novo.

alter table public.occurrences
  add column if not exists location_source text
    check (location_source in ('gps','mapa')),
  add column if not exists gps_accuracy double precision
    check (gps_accuracy is null or gps_accuracy >= 0),
  add column if not exists gps_latitude double precision
    check (gps_latitude is null or (gps_latitude >= -90 and gps_latitude <= 90)),
  add column if not exists gps_longitude double precision
    check (gps_longitude is null or (gps_longitude >= -180 and gps_longitude <= 180));

-- Leitura pública já cobre as colunas novas (grant é na tabela);
-- escrita segue pelas policies existentes (autor edita a sua).
