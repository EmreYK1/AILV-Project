import { useState } from 'react';
import { getUserFriendlyMessage } from '../../error-handling/errorMappers';
import { forgotPassword } from '../../services/authApi';
import type { ForgotPasswordFormValues } from '../../types/auth';
import { validateForgotPasswordForm } from '../../validators/forgotPasswordValidator';
import { useFormWithTouchedValidation } from '../shared/useFormWithTouchedValidation';

const INITIAL_VALUES: ForgotPasswordFormValues = { email: '' };

export function useForgotPasswordForm() {
  const [isSuccess, setIsSuccess] = useState(false);

  const form = useFormWithTouchedValidation(
    INITIAL_VALUES,
    validateForgotPasswordForm,
    async (values, setSubmitError, setIsLoading) => {
      setIsLoading(true);
      try {
        await forgotPassword(values.email.trim());
        setIsSuccess(true);
      } catch (error) {
        setSubmitError(getUserFriendlyMessage(error));
      } finally {
        setIsLoading(false);
      }
    },
    'onLeave'
  );

  return { ...form, isSuccess };
}
