-- ============================================================================
-- Migration 014 (DOWN): Ruecknahme von 014_username_case.up.sql
--
-- Ausfuehren (Docker, nur lokal):
--   docker-compose exec -T db psql -U postgres -d aildb -v ON_ERROR_STOP=1 \
--       < db-migrations/014_username_case.down.sql
-- ============================================================================

DROP INDEX IF EXISTS uq_users_username_lower;
