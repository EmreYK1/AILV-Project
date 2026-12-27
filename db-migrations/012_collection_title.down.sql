-- ============================================================================
-- Migration 012 (DOWN): Ruecknahme von 012_collection_title.up.sql
--
-- ACHTUNG - DATENVERLUST:
--   Selbst vergebene Titel gehen verloren, Sammlungen heissen wieder wie ihr Thema.
--
-- Ausfuehren (Docker, nur lokal):
--   docker-compose exec -T db psql -U postgres -d aildb -v ON_ERROR_STOP=1 \
--       < db-migrations/012_collection_title.down.sql
-- ============================================================================

BEGIN;

ALTER TABLE generation_requests
    DROP COLUMN IF EXISTS title;

COMMIT;
