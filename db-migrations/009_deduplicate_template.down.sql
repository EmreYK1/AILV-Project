-- ============================================================================
-- Migration 009 (DOWN): Ruecknahme von 009_deduplicate_template.up.sql
--
-- Entfernt nur die Vorlage DEDUPLICATE (de und en).
--
-- Ausfuehren (Docker, nur lokal):
--   docker-compose exec -T db psql -U postgres -d aildb -v ON_ERROR_STOP=1 \
--       < db-migrations/009_deduplicate_template.down.sql
-- ============================================================================

BEGIN;

DELETE FROM prompt_templates WHERE stage = 'DEDUPLICATE';

COMMIT;
