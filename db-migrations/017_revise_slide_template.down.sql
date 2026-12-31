-- ============================================================================
-- Migration 017 (DOWN): Prompt-Vorlage SLIDES_REVISE
--
-- Eigenschaften:
--   * entfernt SLIDES_REVISE
--
-- Ausfuehren (Docker, nur lokal):
--   docker-compose exec -T db psql -U postgres -d aildb -v ON_ERROR_STOP=1 \
--       < db-migrations/017_revise_slide_template.down.sql
-- ============================================================================

BEGIN;

DELETE FROM prompt_templates WHERE stage = 'SLIDES_REVISE';

COMMIT;
