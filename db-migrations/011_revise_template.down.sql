-- ============================================================================
-- Migration 011 (DOWN): Prompt-Vorlage REVISE
--
-- Eigenschaften:
--   * entfernt REVISE
--
-- Ausfuehren (Docker, nur lokal):
--   docker-compose exec -T db psql -U postgres -d aildb -v ON_ERROR_STOP=1 \
--       < db-migrations/011_revise_template.down.sql
-- ============================================================================

BEGIN;

DELETE FROM prompt_templates WHERE stage = 'REVISE';

COMMIT;
