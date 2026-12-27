// Gleiche Liste und Regel wie backend/app/services/auth/common_passwords.py.
const COMMON_PASSWORD_WORDS = new Set([
  'abc', 'abcd', 'abcdef', 'abcdefg', 'abcdefgh', 'admin', 'administrator', 'asdf', 'asdfgh', 'asdfghjk',
  'changeme', 'dragon', 'football', 'fussball', 'geheim', 'hallo', 'hallowelt', 'hello', 'iloveyou',
  'letmein', 'login', 'master', 'monkey', 'passwort', 'password', 'princess', 'qwert', 'qwertz',
  'qwertzui', 'qwertzuiop', 'qwerty', 'qwertyui', 'qwertyuiop', 'schatz', 'sommer', 'summer', 'sunshine',
  'superman', 'test', 'user', 'welcome', 'willkommen', 'winter', 'yxcvbnm', 'zxcvbnm',
]);
const MIN_DIFFERENT_CHARACTERS = 4;

function getWord(text: string): string {
  return text.toLowerCase().replace(/^[^\p{L}]+|[^\p{L}]+$/gu, '');
}

export function isPasswordTooCommon(password: string, username = '', email = ''): boolean {
  const word = getWord(password);
  return (
    !word ||
    new Set(password.toLowerCase()).size < MIN_DIFFERENT_CHARACTERS ||
    COMMON_PASSWORD_WORDS.has(word) ||
    word === getWord(username) ||
    word === getWord(email.split('@')[0])
  );
}
