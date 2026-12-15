-- De Olho Colatina — selo "Local confirmado por GPS" (15/12/2026)
-- Como usar: Supabase > SQL Editor > cole este arquivo > Run.
-- Idempotente: pode rodar mais de uma vez sem quebrar nada.
--
-- O que faz: guarda DE ONDE veio o ponto da demanda.
--   location_source = 'gps'  -> capturado pelo GPS do aparelho no local
--   location_source = 'mapa' -> pino marcado/arrastado na mão
--   location_source = null   -> registro antigo, origem desconhecida
-- gps_accuracy = precisão do GPS em metros, quando houve GPS.
--
-- Honestidade: as demandas antigas ficam null de propósito.
-- Sem origem gravada, nenhum selo é exibido — nada de retroagir
-- selo pra quem o banco não confirma. O site já degrada sozinho
-- enquanto este SQL não roda: registra normal, só sem o selo.

alter table public.occurrences
  add column if not exists location_source text
    check (location_source in ('gps','mapa')),
  add column if not exists gps_accuracy double precision
    check (gps_accuracy is null or gps_accuracy >= 0);

-- Leitura pública já cobre as colunas novas (grant é na tabela);
-- escrita segue pelas policies existentes (autor edita a sua).
