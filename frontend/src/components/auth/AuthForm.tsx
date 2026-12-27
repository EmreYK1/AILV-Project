import type { FormEvent, ReactNode } from 'react';
import { ErrorBanner } from '../shared';
import { focusFirstInvalidField } from '../../utils/focusUtils';

interface AuthFormProps {
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
  submitLabel: string;
  loadingLabel: string;
  isLoading: boolean;
  submitError: string | null;
  children: ReactNode;
  links?: ReactNode;
}

export function AuthForm({
  onSubmit,
  submitLabel,
  loadingLabel,
  isLoading,
  submitError,
  children,
  links,
}: AuthFormProps) {
  function handleSubmit(event: FormEvent<HTMLFormElement>): void {
    onSubmit(event);
    focusFirstInvalidField(event.currentTarget);
  }

  return (
    <div className="card">
      <form className="form" onSubmit={handleSubmit} noValidate>
        {children}
        <ErrorBanner message={submitError} />
        <button type="submit" className="primary-button form-submit-button" disabled={isLoading}>
          {isLoading ? loadingLabel : submitLabel}
        </button>
        {links && <div className="auth-links">{links}</div>}
      </form>
    </div>
  );
}
