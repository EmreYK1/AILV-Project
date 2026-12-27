import re

# Formel in LaTeX zwischen Dollarzeichen. Geldbeträge wie "$20 und $30" oder "$10 bis US$ 20" sind keine.
# Gleiche Regel wie in frontend/src/utils/formulaText.ts
_LETTER = "[A-Za-zÄÖÜäöüß]"
FORMULA_PATTERN = re.compile(rf"\$(?!\s|\d[^$\\^_=]*\s{_LETTER}{{2}})([^$\n]+?)(?<!\s)\$(?!\d)")


def split_formulas(text: str) -> list[tuple[str, bool]]:
    """Teilt in (Text, False) und (LaTeX ohne Dollarzeichen, True)."""
    parts = FORMULA_PATTERN.split(text)
    return [(part, i % 2 == 1) for i, part in enumerate(parts) if part]


# Eine Formel zählt wie eine kurze Aussage, egal wie lang ihr LaTeX ist.
def count_words(text: str) -> int:
    return len(FORMULA_PATTERN.sub(" x x x ", text).split())
