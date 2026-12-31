-- ============================================================================
-- Migration 007 (UP): E-Mail-Adressen einheitlich klein schreiben
-- Ticket:   #411
-- Gilt fuer: bereits bestehende Datenbanken (neue Konten speichert das Backend schon so)
--
-- Vorher moegliche Dubletten auflisten. Gibt es welche, muss im Team entschieden
-- werden, welches Konto bleibt; die Migration bricht dann ohne Aenderung ab:
--   SELECT lower(email), array_agg(id ORDER BY created_at), array_agg(username ORDER BY created_at)
--   FROM users GROUP BY lower(email) HAVING count(*) > 1;
--
-- Ausfuehren (Docker, nur lokal):
--   docker-compose exec -T db psql -U postgres -d aildb -v ON_ERROR_STOP=1 \
--       < db-migrations/007_lowercase_emails.up.sql
-- ============================================================================

BEGIN;

DO $$
DECLARE
    duplicates INT;
BEGIN
    SELECT count(*) INTO duplicates
    FROM (SELECT 1 FROM users GROUP BY lower(email) HAVING count(*) > 1) d;
    IF duplicates > 0 THEN
        RAISE EXCEPTION '% E-Mail-Adresse(n) mehrfach vergeben, siehe Abfrage im Kopf dieser Datei', duplicates;
    END IF;
END $$;

UPDATE users SET email = lower(email) WHERE email <> lower(email);

COMMIT;
