import re

# Formel in LaTeX zwischen Dollarzeichen. Geldbeträge wie "$20 und $30" oder "$10 bis US$ 20" sind keine.
# Gleiche Regel wie in frontend/src/utils/formulaText.ts
_LETTER = "[A-Za-zÄÖÜäöüß]"
FORMULA_PATTERN = re.compile(rf"\$(?!\s|\d[^$\\^_=]*\s{_LETTER}{{2}})([^$\n]+?)(?<!\s)\$(?!\d)")

# Die KI lässt die Dollarzeichen manchmal weg, wenn ein ganzer Text nur aus einer Formel besteht.
_COMMAND = re.compile(
    r"\\(?:d?frac|sqrt|cdot|times|sum|prod|int|lim|log|ln|sin|cos|tan|cap|cup|mid|in|leq?|geq?|neq|approx|equiv|"
    r"infty|subseteq|rightarrow|Rightarrow|pm|partial|nabla|forall|exists|overline|bar|hat|vec|binom|alpha|beta|"
    r"gamma|delta|varepsilon|epsilon|theta|lambda|mu|pi|rho|sigma|varphi|phi|omega|Delta|Sigma|Omega|"
    r"mathbb|begin)(?![A-Za-z])"
)
_NOT_A_WORD = re.compile(r"\\(?:text|mathrm|operatorname|begin|end)\{[^}]*\}|\\[A-Za-z]+")


def _is_bare_formula(text: str) -> bool:
    has_path_or_dollar = re.search(r"[A-Za-z]:\\|[$\n]", text)
    has_words = re.search(rf"{_LETTER}{{3}}", _NOT_A_WORD.sub("", text))
    return bool(_COMMAND.search(text)) and not has_path_or_dollar and not has_words


def split_formulas(text: str) -> list[tuple[str, bool]]:
    """Teilt in (Text, False) und (LaTeX ohne Dollarzeichen, True)."""
    if _is_bare_formula(text):
        return [(text, True)]
    parts = FORMULA_PATTERN.split(text)
    return [(part, i % 2 == 1) for i, part in enumerate(parts) if part]


# Eine Formel zählt wie eine kurze Aussage, egal wie lang ihr LaTeX ist.
def count_words(text: str) -> int:
    return len(FORMULA_PATTERN.sub(" x x x ", text).split())
