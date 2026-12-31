"""LaTeX aus Fragen als lesbarer Text im PDF."""

import pytest

from app.services.formula_text import formulas_to_text


@pytest.mark.parametrize("latex, expected", [
    (r"\frac{P(A \cap B)}{P(B)}", "P(A ∩ B)/P(B)"),
    (r"P(A) \cdot P(B)", "P(A) · P(B)"),
    (r"\frac{a + b}{2a}", "(a + b)/2a"),
    (r"x^2 + y_1 = -5", "x² + y₁ = −5"),
    (r"e^{x + y}", "e^(x + y)"),
    (r"\sqrt{a^2 + b^2}", "√(a² + b²)"),
    (r"\sqrt[3]{x}", "³√x"),
    (r"\sum_{i=1}^{n} x_i", "∑ᵢ₌₁ⁿ xᵢ"),
    (r"O(n \log n)", "O(n log n)"),
    (r"\bar{x} \leq \alpha", "x̄ ≤ α"),
])
def test_formulas_become_readable_text(latex, expected):
    assert formulas_to_text(f"${latex}$") == expected


def test_text_around_formulas_stays():
    assert formulas_to_text("Für $A$ und $B$ kostet es $20 und $30.") == "Für A und B kostet es $20 und $30."


def test_unreadable_formula_stays_as_latex():
    assert formulas_to_text(r"Fehler: $\frac{1}$") == r"Fehler: \frac{1}"
