-- ============================================================================
-- Migration 013 (DOWN): Ruecknahme von 013_question_order.up.sql
--
-- ACHTUNG - DATENVERLUST:
--   Die feste Reihenfolge geht verloren, bearbeitete Fragen koennen wieder verrutschen.
--
-- Ausfuehren (Docker, nur lokal):
--   docker-compose exec -T db psql -U postgres -d aildb -v ON_ERROR_STOP=1 \
--       < db-migrations/013_question_order.down.sql
-- ============================================================================

BEGIN;

ALTER TABLE questions
    DROP COLUMN IF EXISTS sequence_number;

COMMIT;
