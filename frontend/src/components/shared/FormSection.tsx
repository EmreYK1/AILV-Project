// Abschnitt eines langen Formulars: links Titel und Erklärung, rechts die Felder.
import type { ReactNode } from 'react';

interface FormSectionProps {
  title: string;
  description?: string;
  children: ReactNode;
}

export function FormSection({ title, description, children }: FormSectionProps) {
  return (
    <div className="form-section">
      <div>
        <h2 className="form-section-title">{title}</h2>
        {description && <p className="form-section-description">{description}</p>}
      </div>
      <div className="form-section-fields">{children}</div>
    </div>
  );
}
