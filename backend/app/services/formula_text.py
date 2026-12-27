"""LaTeX als lesbarer Text für das PDF, zum Beispiel P(A ∩ B)/P(B)."""

import logging
import re
from typing import Any

from latex2mathml.converter import convert
from lxml import etree

from .slide_text import split_formulas

logger = logging.getLogger(__name__)

_SUPERSCRIPTS = str.maketrans("0123456789+-−=()ni", "⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻⁻⁼⁽⁾ⁿⁱ")
_SUBSCRIPTS = str.maketrans("0123456789+-−=()nij", "₀₁₂₃₄₅₆₇₈₉₊₋₋₌₍₎ₙᵢⱼ")
_SCRIPT_CHARS = {"^": "0123456789+-−=()ni", "_": "0123456789+-−=()nij"}
_ACCENTS = {"¯": "\u0304", "―": "\u0304", "→": "\u20d7", "^": "\u0302", "~": "\u0303", "˙": "\u0307"}
_SIGNS = "+-−±"
_SPACED_OPERATORS = set("=≠<>≤≥≈≡∼+-−±⋅·×÷∩∪∈∉⊂⊆⊃⊇∣|→⇒↔⇔←∧∨∖")
# Eine Zahl, ein Name oder ein Aufruf wie P(B) braucht in Brüchen und Wurzeln keine Klammern.
_SIMPLE = re.compile(r"[\w,.\u0300-\u036f\u20d7]*(\([^()]*\))?")


def _tag(node: Any) -> str:
    return etree.QName(node).localname


def _grouped(text: str) -> str:
    return text if _SIMPLE.fullmatch(text) else f"({text})"


def _script(sign: str, text: str) -> str:
    compact = text.replace(" ", "")
    if all(char in _SCRIPT_CHARS[sign] for char in compact):
        return compact.translate(_SUPERSCRIPTS if sign == "^" else _SUBSCRIPTS)
    return sign + _grouped(text)


def _row(nodes: list[Any]) -> str:
    text = ""
    for node in nodes:
        part = _node(node)
        is_operator = _tag(node) == "mo" and part in _SPACED_OPERATORS
        is_sign = part in _SIGNS and (not text or text.endswith(("(", "[", "{", " ", ",")))
        if is_operator and not is_sign:
            part = f" {part} "
        elif part.isalpha() and len(part) > 1 and _tag(node) in ("mi", "mo"):
            part = f" {part} "
        elif part.startswith(("∑", "∏", "∫", "lim")):
            part += " "
        text += part
    return re.sub(r"\s+", " ", text).replace("( ", "(").replace(" )", ")").strip()


def _node(node: Any) -> str:
    tag = _tag(node)
    if tag in ("mi", "mn", "mo", "mtext"):
        text = (node.text or "").replace("\xa0", " ")
        return text if tag == "mtext" else text.strip()
    if tag == "mspace":
        return " "
    if tag == "mtable":
        return "; ".join(", ".join(_node(cell) for cell in row) for row in node)
    children = list(node)
    if tag in ("math", "mrow", "mstyle", "mpadded", "mtd"):
        return _row(children)
    if tag == "msqrt":
        return f"√{_grouped(_row(children))}"

    parts = [_node(child) for child in children]
    if tag == "mfrac":
        return f"{_grouped(parts[0])}/{_grouped(parts[1])}"
    if tag == "mroot":
        return f"{_script('^', parts[1])}√{_grouped(parts[0])}"
    if tag == "mover" and parts[1] in _ACCENTS:
        return parts[0] + _ACCENTS[parts[1]]
    if tag in ("msup", "mover"):
        return parts[0] + _script("^", parts[1])
    if tag in ("msub", "munder"):
        return parts[0] + _script("_", parts[1])
    if tag in ("msubsup", "munderover"):
        return parts[0] + _script("_", parts[1]) + _script("^", parts[2])
    raise ValueError(f"Nicht unterstützt: {tag}")


def _latex_to_text(latex: str) -> str:
    # Die Formel stammt von der KI oder vom Nutzer, und latex2mathml wirft je nach Fehler ganz verschiedene Klassen.
    try:
        return _node(etree.fromstring(convert(latex)))
    except Exception:
        logger.warning("Formel nicht umwandelbar: %r", latex, exc_info=True)
        return latex


def formulas_to_text(text: str) -> str:
    return "".join(_latex_to_text(part) if is_formula else part for part, is_formula in split_formulas(text))
