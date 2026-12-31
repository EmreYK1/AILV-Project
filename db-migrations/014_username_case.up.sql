-- ============================================================================
-- Migration 014 (UP): Benutzernamen unabhaengig von Gross- und Kleinschreibung eindeutig
-- Gilt fuer: bereits bestehende Datenbanken (neue Installationen: db-init/01_tables.sql)
--
-- Gibt es "Emma" und "emma" schon, bricht die Migration ohne Aenderung ab. Dann muss
-- im Team entschieden werden, welches Konto umbenannt wird. Doppelte Namen auflisten:
--   SELECT lower(username), array_agg(username ORDER BY created_at)
--   FROM users GROUP BY lower(username) HAVING count(*) > 1;
--
-- Ausfuehren (Docker, nur lokal):
--   docker-compose exec -T db psql -U postgres -d aildb -v ON_ERROR_STOP=1 \
--       < db-migrations/014_username_case.up.sql
-- ============================================================================

CREATE UNIQUE INDEX IF NOT EXISTS uq_users_username_lower ON users (lower(username));
