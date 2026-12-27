-- ============================================================================
-- Migration 012 (UP): Eigener Titel fuer Fragensammlungen
-- Gilt fuer: bereits bestehende Datenbanken (neue Installationen: db-init/01_tables.sql)
--
-- Eigenschaften:
--   * additiv: fuegt eine optionale Spalte hinzu
--   * idempotent: mehrfaches Ausfuehren ist ungefaehrlich (IF NOT EXISTS)
--   * bestehende Sammlungen heissen weiter wie ihr Thema (title = NULL)
--
-- Ausfuehren (Docker, nur lokal):
--   docker-compose exec -T db psql -U postgres -d aildb -v ON_ERROR_STOP=1 \
--       < db-migrations/012_collection_title.up.sql
-- ============================================================================

BEGIN;

ALTER TABLE generation_requests
    ADD COLUMN IF NOT EXISTS title VARCHAR(255);

COMMIT;
