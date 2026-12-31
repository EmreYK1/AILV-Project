-- ============================================================================
-- Migration 019 (UP): Hochgeladene PDFs speichern
-- Gilt fuer: bereits bestehende Datenbanken (neue Installationen: db-init/01_tables.sql)
--
-- Eigenschaften:
--   * additiv und idempotent: mehrfaches Ausfuehren ist ungefaehrlich
--   * bestehende Eintraege haben kein PDF (upload_document_id = NULL)
--
-- Ausfuehren (Docker, nur lokal):
--   docker-compose exec -T db psql -U postgres -d aildb -v ON_ERROR_STOP=1 \
--       < db-migrations/019_uploaded_documents.up.sql
-- ============================================================================

BEGIN;

CREATE TABLE IF NOT EXISTS uploaded_documents (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    filename TEXT NOT NULL,
    content BYTEA NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_uploaded_documents_user_id ON uploaded_documents (user_id);

ALTER TABLE generation_requests
    ADD COLUMN IF NOT EXISTS upload_document_id UUID REFERENCES uploaded_documents(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_generation_requests_upload_document_id ON generation_requests (upload_document_id);

COMMIT;
