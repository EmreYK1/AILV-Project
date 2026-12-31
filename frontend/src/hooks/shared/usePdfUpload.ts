// src/hooks/shared/usePdfUpload.ts
// Kapselt die Logik und den State für das Hochladen von PDF-Dateien
import { useCallback, useState } from 'react';
import { uploadPdf } from '../../services/uploadApi';
import { MAX_PDF_SIZE_MB } from '../../constants/formConstants';
import { ERROR_CODE_MESSAGES } from '../../error-handling/errorCodes';
import { getUserFriendlyMessage } from '../../error-handling/errorMappers';

const MAX_PDF_SIZE = MAX_PDF_SIZE_MB * 1024 * 1024;

interface UsePdfUploadProps {
  onExtractedText: (text: string, documentId?: string) => void;
}

// Manche Systeme melden für PDF-Dateien keinen MIME-Typ, daher zählt auch die Endung.
function isPdf(file: File): boolean {
  return file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf');
}

export const usePdfUpload = ({ onExtractedText }: UsePdfUploadProps) => {
  const [file, setFile] = useState<File | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const reset = useCallback(() => {
    setFile(null);
    setError(null);
  }, []);

  const uploadFile = async (selectedFile: File) => {
    if (!isPdf(selectedFile)) {
      setError(ERROR_CODE_MESSAGES.upload_invalid_type);
      return;
    }

    if (selectedFile.size > MAX_PDF_SIZE) {
      setError(ERROR_CODE_MESSAGES.upload_file_too_large);
      return;
    }

    setError(null);
    setLoading(true);

    try {
      const response = await uploadPdf(selectedFile);
      if (!response.extracted_text) {
        setError(ERROR_CODE_MESSAGES.upload_no_text);
        return;
      }
      setFile(selectedFile);
      onExtractedText(response.extracted_text, response.document_id ?? undefined);
    } catch (err: unknown) {
      setError(getUserFriendlyMessage(err));
    } finally {
      setLoading(false);
    }
  };

  return {
    file,
    loading,
    error,
    uploadFile,
    reset,
  };
};
