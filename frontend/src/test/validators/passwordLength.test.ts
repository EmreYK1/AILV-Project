import { describe, expect, it } from 'vitest';
import { validateChangePasswordForm } from '../../validators/changePasswordValidator';
import { validateRegisterForm } from '../../validators/registerValidator';
import { validateResetPasswordForm } from '../../validators/resetPasswordValidator';

const register = { username: 'emma', email: 'emma@example.com' };

describe('Längengrenzen für Konten', () => {
  it.each([
    ['72 einfache Zeichen', 'abcdefgh'.repeat(9), false],
    ['73 einfache Zeichen', `${'abcdefgh'.repeat(9)}x`, true],
    ['36 Umlaute mit 72 Byte', 'äöüß'.repeat(9), false],
    ['37 Umlaute mit 74 Byte', `${'äöüß'.repeat(9)}ä`, true],
  ])('prüft das Passwort in Byte: %s', (_name, password, tooLong) => {
    const errors = [
      validateRegisterForm({ ...register, password, confirmPassword: password }).password,
      validateResetPasswordForm({ newPassword: password, confirmPassword: password }).newPassword,
      validateChangePasswordForm({
        currentPassword: 'alt', newPassword: password, confirmPassword: password,
      }).newPassword,
    ];

    for (const error of errors) {
      if (tooLong) expect(error).toContain('zu lang');
      else expect(error).toBeUndefined();
    }
  });

  it('erlaubt höchstens 100 Zeichen im Benutzernamen', () => {
    const values = { ...register, password: 'Passwort-1', confirmPassword: 'Passwort-1' };

    expect(validateRegisterForm({ ...values, username: 'x'.repeat(100) }).username).toBeUndefined();
    expect(validateRegisterForm({ ...values, username: 'x'.repeat(101) }).username).toContain('100');
  });
});
