-- ============================================================================
-- Migration 019 (DOWN): Ruecknahme von 019_uploaded_documents.up.sql
--
-- ACHTUNG - DATENVERLUST:
--   Alle gespeicherten PDFs gehen verloren. Fragen, Folien und der ausgelesene Text bleiben.
--
-- Ausfuehren (Docker, nur lokal):
--   docker-compose exec -T db psql -U postgres -d aildb -v ON_ERROR_STOP=1 \
--       < db-migrations/019_uploaded_documents.down.sql
-- ============================================================================

BEGIN;

ALTER TABLE generation_requests
    DROP COLUMN IF EXISTS upload_document_id;

DROP TABLE IF EXISTS uploaded_documents;

COMMIT;
