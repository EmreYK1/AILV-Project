// src/hooks/auth/useRegisterForm.ts
// Kümmert sich um Registrierungslogik

import { useAuth } from '../../context/AuthContext';
import { loginUser, registerUser } from '../../services/authApi';
import type { RegisterFormValues } from '../../types/auth';
import { getRegistrationErrorMessage } from '../../error-handling/errorMappers';
import { validateRegisterForm } from '../../validators/registerValidator';
import { useFormWithTouchedValidation } from '../shared/useFormWithTouchedValidation';

const INITIAL_VALUES: RegisterFormValues = {
  username: '',
  email: '',
  password: '',
  confirmPassword: '',
};

interface UseRegisterFormProps {
  onAutoLoginFailed: (username: string) => void;
}

export function useRegisterForm({ onAutoLoginFailed }: UseRegisterFormProps) {
  const { login } = useAuth();

  return useFormWithTouchedValidation(
    INITIAL_VALUES,
    validateRegisterForm,
    async (values, setSubmitError, setIsLoading) => {
      setIsLoading(true);
      try {
        const username = values.username.trim();
        await registerUser(username, values.email.trim(), values.password);
        try {
          const response = await loginUser(username, values.password);
          login(response.access_token);
        } catch {
          // Das Konto gibt es schon, eine Fehlermeldung im Formular wäre falsch.
          onAutoLoginFailed(username);
        }
      } catch (error) {
        setSubmitError(getRegistrationErrorMessage(error));
      } finally {
        setIsLoading(false);
      }
    },
    'onLeave'
  );
}
