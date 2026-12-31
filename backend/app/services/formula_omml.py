"""LaTeX als bearbeitbare PowerPoint-Formel (OMML). MathML dient als Zwischenschritt."""

import logging
from typing import Any
from xml.sax.saxutils import escape, quoteattr

from latex2mathml.converter import convert
from lxml import etree

logger = logging.getLogger(__name__)

_NAMESPACES = (
    'xmlns:a14="http://schemas.microsoft.com/office/drawing/2010/main" '
    'xmlns:m="http://schemas.openxmlformats.org/officeDocument/2006/math" '
    'xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"'
)
_LARGE_OPERATORS = "∑∏∫∬∭∮⋃⋂"
_THIN_SPACE = "\u2009"
_GROUPS = ("math", "mrow", "mstyle", "mpadded", "mtd")


class _OmmlWriter:
    def __init__(self, size: int, color: str) -> None:
        self._size = size
        self._color = color

    def _run(self, text: str, italic: bool) -> str:
        style = "" if italic else '<m:rPr><m:sty m:val="p"/></m:rPr>'
        return (
            f'<m:r>{style}<a:rPr lang="de-DE" sz="{self._size * 100}" i="{int(italic)}">'
            f'<a:solidFill><a:srgbClr val="{self._color}"/></a:solidFill><a:latin typeface="Cambria Math"/></a:rPr>'
            f"<m:t>{escape(text)}</m:t></m:r>"
        )

    def row(self, nodes: list[Any]) -> str:
        xml = ""
        for i, node in enumerate(nodes):
            if _is_bracketed_matrix(nodes[i:i + 3]):
                return xml + self._fenced(nodes[i:i + 3]) + self.row(nodes[i + 3:])
            if _is_large_operator(node):
                # Der Operator umschließt in OMML alles, was auf ihn folgt.
                return xml + self._large_operator(node, nodes[i + 1:])
            if i > 0 and _is_function_name(node):
                xml += self._run(_THIN_SPACE, italic=False)
            xml += self.node(node)
            if _is_function_name(node):
                xml += self._run(_THIN_SPACE, italic=False)
        return xml

    def _large_operator(self, node: Any, rest: list[Any]) -> str:
        base, *limits = node
        has_sub = _tag(node) != "msup"
        sub = self.node(limits[0]) if has_sub else ""
        sup = self.node(limits[-1]) if _tag(node) not in ("msub", "munder") else ""
        hidden = f'<m:subHide m:val="{int(not sub)}"/><m:supHide m:val="{int(not sup)}"/>'
        return (
            f"<m:nary><m:naryPr><m:chr m:val={quoteattr(base.text)}/>{hidden}</m:naryPr>"
            f"<m:sub>{sub}</m:sub><m:sup>{sup}</m:sup><m:e>{self.row(rest)}</m:e></m:nary>"
        )

    def _fenced(self, nodes: list[Any]) -> str:
        begin, *inner, end = nodes
        return (
            f"<m:d><m:dPr><m:begChr m:val={quoteattr(begin.text or '')}/><m:endChr m:val={quoteattr(end.text or '')}/>"
            f"</m:dPr><m:e>{self.row(inner)}</m:e></m:d>"
        )

    def node(self, node: Any) -> str:
        tag = _tag(node)
        children = list(node)
        if tag in _GROUPS:
            return self._fenced(children) if _is_fenced(children) else self.row(children)
        if tag == "mspace":
            return self._run(" ", italic=False)
        if tag in ("mi", "mn", "mo", "mtext"):
            text = node.text or ""
            if text.startswith("\\"):
                raise ValueError(f"Unbekannter Befehl {text}")
            return self._run(text, italic=tag == "mi" and len(text) == 1)
        if tag == "mtable":
            rows = "".join(
                "<m:mr>" + "".join(f"<m:e>{self.node(cell)}</m:e>" for cell in table_row) + "</m:mr>" for table_row in node
            )
            return f"<m:m>{rows}</m:m>"

        parts = [self.node(child) for child in children]
        if tag == "mfrac":
            num, den = parts
            return f"<m:f><m:num>{num}</m:num><m:den>{den}</m:den></m:f>"
        if tag == "msup":
            base, sup = parts
            return f"<m:sSup><m:e>{base}</m:e><m:sup>{sup}</m:sup></m:sSup>"
        if tag == "msub":
            base, sub = parts
            return f"<m:sSub><m:e>{base}</m:e><m:sub>{sub}</m:sub></m:sSub>"
        if tag == "msubsup":
            base, sub, sup = parts
            return f"<m:sSubSup><m:e>{base}</m:e><m:sub>{sub}</m:sub><m:sup>{sup}</m:sup></m:sSubSup>"
        if tag == "msqrt":
            return f'<m:rad><m:radPr><m:degHide m:val="1"/></m:radPr><m:deg/><m:e>{"".join(parts)}</m:e></m:rad>'
        if tag == "mroot":
            base, degree = parts
            return f"<m:rad><m:deg>{degree}</m:deg><m:e>{base}</m:e></m:rad>"
        if tag == "munder":
            base, under = parts
            return f"<m:limLow><m:e>{base}</m:e><m:lim>{under}</m:lim></m:limLow>"
        if tag == "mover":
            base, over = parts
            if (children[1].text or "") == "¯":
                return f'<m:bar><m:barPr><m:pos m:val="top"/></m:barPr><m:e>{base}</m:e></m:bar>'
            return f"<m:limUpp><m:e>{base}</m:e><m:lim>{over}</m:lim></m:limUpp>"
        raise ValueError(f"Nicht unterstützt: {tag}")


def _tag(node: Any) -> str:
    return etree.QName(node).localname


# Zum Beispiel log oder sin; ohne Abstand stünde dort "nlogn".
def _is_function_name(node: Any) -> bool:
    text = node.text or ""
    return _tag(node) in ("mi", "mo") and len(text) > 1 and text.isalpha()


def _is_large_operator(node: Any) -> bool:
    return (
        _tag(node) in ("msub", "msup", "msubsup", "munder", "munderover")
        and (node[0].text or "").strip() != "" and node[0].text in _LARGE_OPERATORS
    )


def _is_bracketed_matrix(nodes: list[Any]) -> bool:
    return [_tag(node) for node in nodes] == ["mo", "mtable", "mo"]


def _is_fenced(nodes: list[Any]) -> bool:
    return len(nodes) >= 3 and nodes[0].get("form") == "prefix" and nodes[-1].get("form") == "postfix"


def latex_to_omml(latex: str, size: int, color: str) -> str | None:
    """XML für einen Absatz; None, wenn sich die Formel nicht umwandeln lässt."""
    # Die Formel stammt von der KI oder vom Nutzer, und latex2mathml wirft je nach Fehler ganz verschiedene Klassen.
    try:
        body = _OmmlWriter(size, color).node(etree.fromstring(convert(latex)))
        xml = f"<a14:m {_NAMESPACES}><m:oMath>{body}</m:oMath></a14:m>"
        etree.fromstring(xml)
        return xml
    except Exception:
        logger.warning("Formel nicht umwandelbar: %r", latex, exc_info=True)
        return None
