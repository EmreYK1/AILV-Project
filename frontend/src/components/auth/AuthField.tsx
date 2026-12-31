import { useState, type ChangeEvent, type FocusEvent } from 'react';
import { PasswordStrengthMeter } from './PasswordStrengthMeter';
import { PasswordVisibilityToggle } from './PasswordVisibilityToggle';

interface AuthFieldProps {
  name: string;
  label: string;
  type: 'text' | 'email' | 'password';
  value: string;
  onChange: (event: ChangeEvent<HTMLInputElement>) => void;
  onBlur: (event: FocusEvent<HTMLInputElement>) => void;
  autoComplete: string;
  error?: string;
  helper?: string;
  autoFocus?: boolean;
  showStrength?: boolean;
}

export function AuthField({
  name,
  label,
  type,
  value,
  onChange,
  onBlur,
  autoComplete,
  error,
  helper,
  autoFocus,
  showStrength,
}: AuthFieldProps) {
  const [isPasswordVisible, setIsPasswordVisible] = useState(false);
  const isPassword = type === 'password';
  const helperId = `${name}-helper`;
  const errorId = `${name}-error`;
  const describedBy = [
    helper ? helperId : '',
    showStrength && value ? `${name}-password-strength` : '',
    error ? errorId : '',
  ].filter(Boolean).join(' ');

  const input = (
    <input
      id={name}
      name={name}
      type={isPasswordVisible ? 'text' : type}
      className={`form-input${error ? ' form-input--error' : ''}`}
      value={value}
      onChange={onChange}
      onBlur={onBlur}
      autoComplete={autoComplete}
      autoFocus={autoFocus}
      aria-invalid={Boolean(error)}
      aria-describedby={describedBy || undefined}
      required
    />
  );

  return (
    <div className="form-row">
      <label className="form-label" htmlFor={name}>
        {label}
      </label>
      {helper && <p id={helperId} className="form-helper">{helper}</p>}
      {isPassword ? (
        <div className="form-input-wrapper form-input-wrapper--password">
          {input}
          <PasswordVisibilityToggle
            isVisible={isPasswordVisible}
            onToggle={() => setIsPasswordVisible((visible) => !visible)}
            showLabel={`Eingabe anzeigen: ${label}`}
            hideLabel={`Eingabe verbergen: ${label}`}
          />
        </div>
      ) : input}
      {showStrength && <PasswordStrengthMeter password={value} idPrefix={name} />}
      {error && <p id={errorId} className="form-error-message">{error}</p>}
    </div>
  );
}
