"""Formeln in LaTeX werden zu bearbeitbaren PowerPoint-Formeln (OMML)."""

import pytest
from lxml import etree

from app.services.formula_omml import latex_to_omml

M = "{http://schemas.openxmlformats.org/officeDocument/2006/math}"


def convert(latex: str):
    xml = latex_to_omml(latex, 20, "161B2E")
    return None if xml is None else etree.fromstring(xml)


def text(element) -> str:
    return "".join(element.itertext())


def test_fraction_has_numerator_and_denominator():
    fraction = convert(r"\frac{P(B \mid A)}{P(B)}").find(f".//{M}f")
    assert text(fraction.find(f"{M}num")) == "P(B∣A)"
    assert text(fraction.find(f"{M}den")) == "P(B)"


@pytest.mark.parametrize(("latex", "tag"), [
    ("x^2", "sSup"), ("x_i", "sSub"), ("x_i^2", "sSubSup"), (r"\sqrt{x}", "rad"), (r"\sqrt[3]{x}", "rad"),
    (r"\bar{x}", "bar"), (r"\hat{x}", "limUpp"), (r"\left(\frac{a}{b}\right)", "d"),
    (r"\begin{pmatrix}1&2\\3&4\end{pmatrix}", "m"),
])
def test_supported_structures(latex, tag):
    assert convert(latex).find(f".//{M}{tag}") is not None


def test_matrix_inside_a_formula_keeps_growing_brackets():
    formula = convert(r"R = \begin{pmatrix}1&2\\3&4\end{pmatrix} x")
    assert formula.find(f".//{M}d/{M}e/{M}m") is not None
    assert text(formula) == "R=1234x"


def test_sum_contains_limits_and_the_following_terms():
    operator = convert(r"\sum_{i=1}^{n} x_i").find(f".//{M}nary")
    assert text(operator.find(f"{M}sub")) == "i=1"
    assert text(operator.find(f"{M}sup")) == "n"
    assert text(operator.find(f"{M}e")) == "xi"


def test_operators_like_less_than_are_escaped():
    assert text(convert("a < b")) == "a<b"


@pytest.mark.parametrize("latex", [r"\frac{1}", r"\unbekannt{x}", r"\frac{", "{" * 5000])
def test_broken_formula_is_not_converted(latex):
    assert latex_to_omml(latex, 20, "161B2E") is None
