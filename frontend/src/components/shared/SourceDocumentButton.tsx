import { useState } from 'react';
import { FileText } from 'lucide-react';
import { getUserFriendlyMessage } from '../../error-handling/errorMappers';
import { downloadSourceDocument } from '../../services/exportApi';
import { ErrorBanner } from './ErrorBanner';

interface SourceDocumentButtonProps {
  requestId: string;
  name: string;
}

export function SourceDocumentButton({ requestId, name }: SourceDocumentButtonProps) {
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleClick = async () => {
    setIsLoading(true);
    setError(null);
    try {
      await downloadSourceDocument(requestId, name);
    } catch (downloadError) {
      setError(getUserFriendlyMessage(downloadError));
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="source-document">
      <span>Unterlage:</span>
      <button
        type="button"
        className="secondary-button source-document__button"
        aria-label={`Unterlage ${name} herunterladen`}
        title="Herunterladen"
        onClick={handleClick}
        disabled={isLoading}
      >
        <FileText aria-hidden="true" />
        <span className="source-document__name">{name}</span>
      </button>
      <ErrorBanner message={error} />
    </div>
  );
}
