import { PASSWORD_CHANGED_NOTICE } from '../../constants/authConstants';
import { changePassword } from '../../services/authApi';
import { useAuth } from '../../context/AuthContext';
import type { ChangePasswordFormValues } from '../../types/auth';
import { getChangePasswordErrorMessage } from '../../error-handling/errorMappers';
import { validateChangePasswordForm } from '../../validators/changePasswordValidator';
import { useFormWithTouchedValidation } from '../shared/useFormWithTouchedValidation';

const INITIAL_VALUES: ChangePasswordFormValues = {
  currentPassword: '',
  newPassword: '',
  confirmPassword: '',
};

export function useChangePasswordForm() {
  const { logout } = useAuth();

  return useFormWithTouchedValidation(
    INITIAL_VALUES,
    validateChangePasswordForm,
    async (values, setSubmitError, setIsLoading) => {
      setIsLoading(true);
      try {
        await changePassword(values.currentPassword, values.newPassword);
        logout(PASSWORD_CHANGED_NOTICE);
      } catch (error) {
        setSubmitError(getChangePasswordErrorMessage(error));
      } finally {
        setIsLoading(false);
      }
    },
    'onLeave'
  );
}
