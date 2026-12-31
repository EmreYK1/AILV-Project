# Gleiche Liste und Regel wie frontend/src/validators/commonPassword.ts.
import re

COMMON_PASSWORD_WORDS = frozenset({
    "abc", "abcd", "abcdef", "abcdefg", "abcdefgh", "admin", "administrator", "asdf", "asdfgh", "asdfghjk",
    "changeme", "dragon", "football", "fussball", "geheim", "hallo", "hallowelt", "hello", "iloveyou",
    "letmein", "login", "master", "monkey", "passwort", "password", "princess", "qwert", "qwertz",
    "qwertzui", "qwertzuiop", "qwerty", "qwertyui", "qwertyuiop", "schatz", "sommer", "summer", "sunshine",
    "superman", "test", "user", "welcome", "willkommen", "winter", "yxcvbnm", "zxcvbnm",
})
MIN_DIFFERENT_CHARACTERS = 4
_NON_LETTERS_AROUND = re.compile(r"^[\W\d_]+|[\W\d_]+$")


def _word(text: str) -> str:
    return _NON_LETTERS_AROUND.sub("", text.lower())


def is_password_too_common(password: str, username: str, email: str) -> bool:
    word = _word(password)
    return (
        not word
        or len(set(password.lower())) < MIN_DIFFERENT_CHARACTERS
        or word in COMMON_PASSWORD_WORDS
        or word in {_word(username), _word(email.split("@")[0])}
    )
