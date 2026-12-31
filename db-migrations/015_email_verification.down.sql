-- ============================================================================
-- Migration 015 (DOWN): Ruecknahme von 015_email_verification.up.sql
--
-- ACHTUNG - DATENVERLUST:
--   Welche E-Mail-Adressen bestaetigt sind, geht verloren.
--
-- Ausfuehren (Docker, nur lokal):
--   docker-compose exec -T db psql -U postgres -d aildb -v ON_ERROR_STOP=1 \
--       < db-migrations/015_email_verification.down.sql
-- ============================================================================

BEGIN;

DROP TABLE IF EXISTS rate_limit_attempts;
ALTER TABLE users DROP COLUMN IF EXISTS email_verified_at;

COMMIT;
