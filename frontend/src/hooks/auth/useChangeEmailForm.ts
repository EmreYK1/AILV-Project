import { getChangeEmailErrorMessage } from '../../error-handling/errorMappers';
import { changeEmail } from '../../services/authApi';
import type { ChangeEmailFormValues } from '../../types/auth';
import { validateChangeEmailForm } from '../../validators/changeEmailValidator';
import { useFormWithTouchedValidation } from '../shared/useFormWithTouchedValidation';

const INITIAL_VALUES: ChangeEmailFormValues = { email: '', currentPassword: '' };

export function useChangeEmailForm({ onSuccess }: { onSuccess: () => void }) {
  return useFormWithTouchedValidation(
    INITIAL_VALUES,
    validateChangeEmailForm,
    async (values, setSubmitError, setIsLoading) => {
      setIsLoading(true);
      try {
        await changeEmail(values.email.trim(), values.currentPassword);
        onSuccess();
      } catch (error) {
        setSubmitError(getChangeEmailErrorMessage(error));
      } finally {
        setIsLoading(false);
      }
    },
    'onLeave'
  );
}
