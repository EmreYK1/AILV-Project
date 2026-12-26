// src/hooks/shared/usePdfUpload.ts
// Kapselt die Logik und den State für das Hochladen von PDF-Dateien
import { useCallback, useState } from 'react';
import { uploadPdf } from '../../services/uploadApi';
import { ERROR_CODE_MESSAGES } from '../../error-handling/errorCodes';
import { getUserFriendlyMessage } from '../../error-handling/errorMappers';

interface UsePdfUploadProps {
  onExtractedText: (text: string) => void;
}

// Manche Systeme melden für PDF-Dateien keinen MIME-Typ, daher zählt auch die Endung.
function isPdf(file: File): boolean {
  return file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf');
}

export const usePdfUpload = ({ onExtractedText }: UsePdfUploadProps) => {
  const [file, setFile] = useState<File | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [wasTruncated, setWasTruncated] = useState(false);

  const reset = useCallback(() => {
    setFile(null);
    setError(null);
    setWasTruncated(false);
  }, []);

  const uploadFile = async (selectedFile: File) => {
    if (!isPdf(selectedFile)) {
      setError(ERROR_CODE_MESSAGES.upload_invalid_type);
      return;
    }

    reset();
    setFile(selectedFile);
    setLoading(true);

    try {
      const response = await uploadPdf(selectedFile);
      setWasTruncated(response.was_truncated);
      onExtractedText(response.extracted_text);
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
    wasTruncated,
    uploadFile,
    reset,
  };
};
