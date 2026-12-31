from __future__ import annotations

import io
import math
import re
from typing import Any

from pptx import Presentation
from pptx.dml.color import RGBColor
from pptx.enum.shapes import MSO_SHAPE
from pptx.enum.text import MSO_ANCHOR, MSO_AUTO_SIZE, PP_ALIGN
from pptx.oxml import parse_xml
from pptx.oxml.ns import nsdecls
from pptx.util import Emu, Inches, Pt

from .formula_omml import latex_to_omml
from .slide_text import split_formulas

# Farben wie in base.css, damit Export und Vorschau zusammenpassen
_PRIMARY = RGBColor(0x2B, 0x3A, 0x8F)
_PRIMARY_LIGHT = RGBColor(0xEC, 0xEE, 0xFA)
_PRIMARY_BORDER = RGBColor(0xC2, 0xC9, 0xEA)
_SUCCESS = RGBColor(0x0B, 0x7A, 0x55)
_SUCCESS_TEXT = RGBColor(0x0A, 0x5A, 0x40)
_TEXT_PRIMARY = RGBColor(0x16, 0x1B, 0x2E)
_TEXT_SECONDARY = RGBColor(0x45, 0x4C, 0x63)
_TEXT_MUTED = RGBColor(0x5C, 0x64, 0x7C)
_EXAMPLE_TEXT = RGBColor(0x85, 0x3F, 0x0B)
_EXAMPLE_BG = RGBColor(0xFF, 0xF2, 0xE5)
_CODE_BG = RGBColor(0xF4, 0xF5, 0xF9)
_WHITE = RGBColor(0xFF, 0xFF, 0xFF)

# Alle Maße in Zoll, Folie im Format 16:9
_SLIDE_WIDTH = 13.333
_SLIDE_HEIGHT = 7.5
_LEFT = 0.9
_WIDTH = 11.533
_TITLE_TOP = 0.45
_TITLE_HEIGHT = 1.15
_BODY_TOP = 1.95
_BODY_BOTTOM = 6.75
_GAP = 0.3

_LAYOUT_TITLE_SLIDE = 0
_LAYOUT_TITLE_AND_CONTENT = 1
_LAYOUT_TITLE_ONLY = 5

_BODY_SIZES = (26, 24, 22, 20, 18, 16, 14, 12)
_CARD_SIZES = (24, 22, 20, 18, 16, 14, 12)
_FOOTER_SIZE = 10
_PARAGRAPH_SPACING = 8
_LINE_HEIGHT = 1.2
_FRACTION_EXTRA_LINES = 0.5
# Durchschnittliche Zeichenbreite von Calibri im Verhältnis zur Schriftgröße
_CHAR_WIDTH = 0.5
# Einzelne Wörter können deutlich breiter als der Durchschnitt sein
_WORD_CHAR_WIDTH = 0.58

_CODE_FONT = "Consolas"
_CODE_CHAR_WIDTH = 0.55
_CODE_SIZES = (20, 18, 16, 14, 12, 11, 10)
_MAX_CODE_HEIGHT = 3.4


# Für die Größe zählt, was zu sehen ist: ohne LaTeX-Befehle, bei Brüchen nur etwa die Hälfte.
def _visible_text(text: str) -> str:
    return "".join(
        re.sub(r"\\[a-zA-Z]+|[\\{}^_]", "", part) if is_formula else part for part, is_formula in split_formulas(text)
    )


def _text_height(texts: list[str], size: int, width: float) -> float:
    chars_per_line = max(1, int(width * 72 / (size * _CHAR_WIDTH)))
    lines = sum(math.ceil(len(_visible_text(line)) / chars_per_line) or 1 for text in texts for line in text.split("\n"))
    lines += _FRACTION_EXTRA_LINES * sum("\\frac" in text for text in texts)
    return (lines * size * _LINE_HEIGHT + len(texts) * _PARAGRAPH_SPACING) / 72


# PowerPoint passt Text erst beim Bearbeiten an, deshalb steht die passende Größe schon in der Datei.
def _fit_size(texts: list[str], sizes: tuple[int, ...], width: float, height: float) -> int:
    longest_word = max((len(word) for text in texts for word in _visible_text(text).split()), default=0)
    for size in sizes:
        word_fits = longest_word * size * _WORD_CHAR_WIDTH / 72 <= width
        if word_fits and _text_height(texts, size, width) <= height:
            return size
    return sizes[-1]


def _place(shape: Any, left: float, top: float, width: float, height: float) -> None:
    shape.left, shape.top, shape.width, shape.height = (Inches(v) for v in (left, top, width, height))


def _add_run(paragraph: Any, text: str, size: int, color: RGBColor, *, bold: bool = False, italic: bool = False) -> None:
    run = paragraph.add_run()
    run.text = text
    run.font.size = Pt(size)
    run.font.color.rgb = color
    run.font.bold = bold
    run.font.italic = italic


# Setzt Formeln als bearbeitbare Formeln; nicht umwandelbare bleiben als Text stehen.
def _add_text(paragraph: Any, text: str, size: int, color: RGBColor, *, bold: bool = False, italic: bool = False) -> None:
    for part, is_formula in split_formulas(text):
        omml = latex_to_omml(part, size, str(color)) if is_formula else None
        if omml:
            paragraph._p.append(parse_xml(omml))
        else:
            _add_run(paragraph, f"${part}$" if is_formula else part, size, color, bold=bold, italic=italic)


# Ein neuer Textrahmen enthält bereits einen leeren Paragraph; dieser wird zuerst gefüllt
def _next_paragraph(tf: Any) -> Any:
    # tf.text kennt keine Formeln, deshalb zählen die Elemente.
    is_empty = len(tf.paragraphs) == 1 and len(tf.paragraphs[0]._p) == (tf.paragraphs[0]._p.pPr is not None)
    p = tf.paragraphs[0] if is_empty else tf.add_paragraph()
    p.space_before = Pt(0)
    p.space_after = Pt(_PARAGRAPH_SPACING)
    return p


# Echte Aufzählung statt Zeichen im Text; numbering ist ein PowerPoint-Schema wie "alphaUcPeriod".
def _set_marker(paragraph: Any, color: RGBColor | None, numbering: str | None = None) -> None:
    p_pr = paragraph._p.get_or_add_pPr()
    indent = Inches(0.4) if color is not None else 0
    p_pr.set("marL", str(indent))
    p_pr.set("indent", str(-indent))
    if color is None:
        p_pr.append(parse_xml(f"<a:buNone {nsdecls('a')}/>"))
        return
    p_pr.append(parse_xml(f'<a:buClr {nsdecls("a")}><a:srgbClr val="{color}"/></a:buClr>'))
    p_pr.append(parse_xml(f'<a:buFont {nsdecls("a")} typeface="Arial"/>'))
    marker = f'<a:buAutoNum {nsdecls("a")} type="{numbering}"/>' if numbering else f'<a:buChar {nsdecls("a")} char="•"/>'
    p_pr.append(parse_xml(marker))


def _add_example_paragraph(tf: Any, text: str, size: int) -> None:
    p = _next_paragraph(tf)
    _set_marker(p, None)
    _add_run(p, "Bsp.: ", size, _EXAMPLE_TEXT, bold=True)
    _add_text(p, text, size, _EXAMPLE_TEXT, italic=True)


def _add_box(slide: Any, left: float, top: float, width: float, height: float, fill: RGBColor, line: RGBColor | None = None) -> Any:
    shape = slide.shapes.add_shape(MSO_SHAPE.ROUNDED_RECTANGLE, *(Inches(v) for v in (left, top, width, height)))
    shape.adjustments[0] = 0.12 / min(width, height)
    shape.shadow.inherit = False
    shape.fill.solid()
    shape.fill.fore_color.rgb = fill
    if line is None:
        shape.line.fill.background()
    else:
        shape.line.color.rgb = line
    tf = shape.text_frame
    tf.word_wrap = True
    tf.margin_left = tf.margin_right = Inches(0.25)
    return shape


def _add_bar(slide: Any, left: float, top: float, width: float, height: float, color: RGBColor) -> None:
    bar = slide.shapes.add_shape(MSO_SHAPE.RECTANGLE, *(Inches(v) for v in (left, top, width, height)))
    bar.shadow.inherit = False
    bar.fill.solid()
    bar.fill.fore_color.rgb = color
    bar.line.fill.background()


def _add_footer(slide: Any) -> None:
    for text, left, alignment in (("AI-LV Assistant", _LEFT, PP_ALIGN.LEFT), ("", _LEFT + _WIDTH - 2, PP_ALIGN.RIGHT)):
        box = slide.shapes.add_textbox(Inches(left), Inches(6.95), Inches(2), Inches(0.35))
        p = box.text_frame.paragraphs[0]
        p.alignment = alignment
        if text:
            _add_run(p, text, _FOOTER_SIZE, _TEXT_MUTED)
        else:
            # Feld statt fester Zahl, damit die Nummer nach dem Umsortieren in PowerPoint stimmt
            p._p.append(parse_xml(
                f'<a:fld {nsdecls("a")} id="{{B6F15528-21DE-4FAA-801E-634DDDAF4B2B}}" type="slidenum">'
                f'<a:rPr lang="de-DE" sz="{_FOOTER_SIZE * 100}"><a:solidFill><a:srgbClr val="{_TEXT_MUTED}"/></a:solidFill></a:rPr>'
                "<a:t>‹Nr.›</a:t></a:fld>"
            ))


def build_slides_pptx(slides: list[dict], topic: str) -> bytes:
    prs = Presentation()
    prs.slide_width = Inches(_SLIDE_WIDTH)
    prs.slide_height = Inches(_SLIDE_HEIGHT)
    prs.core_properties.title = topic
    prs.core_properties.author = ""

    for slide_data in sorted(slides, key=lambda s: s.get("position", 0)):
        if slide_data.get("slide_type") == "title":
            slide = _render_title(prs, slide_data)
        else:
            slide = _render_content(prs, slide_data)
        _add_footer(slide)
        if slide_data.get("notes"):
            slide.notes_slide.notes_text_frame.text = slide_data["notes"]

    buffer = io.BytesIO()
    prs.save(buffer)
    return buffer.getvalue()


def _render_title(prs: Any, data: dict[str, Any]) -> Any:
    slide = prs.slides.add_slide(prs.slide_layouts[_LAYOUT_TITLE_SLIDE])
    title, subtitle = slide.placeholders[0], slide.placeholders[1]

    _place(title, _LEFT, 1.6, _WIDTH, 2.0)
    title.text_frame.word_wrap = True
    title.text_frame.vertical_anchor = MSO_ANCHOR.BOTTOM
    text = data.get("title") or ""
    _add_text(title.text_frame.paragraphs[0], text, _fit_size([text], (48, 44, 40, 36, 32, 28), _WIDTH, 1.9), _PRIMARY, bold=True)

    bullets: list[str] = data.get("bullets") or []
    if bullets:
        _place(subtitle, _LEFT, 3.9, _WIDTH, 2.4)
        tf = subtitle.text_frame
        tf.word_wrap = True
        size = _fit_size(bullets, _BODY_SIZES, _WIDTH, 2.3)
        for bullet in bullets:
            p = _next_paragraph(tf)
            p.alignment = PP_ALIGN.CENTER
            _add_text(p, bullet, size, _TEXT_SECONDARY)
    else:
        subtitle._element.getparent().remove(subtitle._element)

    _add_bar(slide, 0, 0, _SLIDE_WIDTH, 0.14, _PRIMARY)
    return slide


def _render_content(prs: Any, data: dict[str, Any]) -> Any:
    is_closing = data.get("slide_type") == "closing"
    accent = _SUCCESS if is_closing else _PRIMARY
    layout = data.get("layout")
    bullets: list[str] = data.get("bullets") or []
    examples: list[str] = data.get("examples") or []
    body_text: str = data.get("body_text") or ""
    columns: list[dict] = data.get("columns") or []

    uses_shapes = (layout == "process" and bullets) or (layout == "comparison" and columns)
    slide = prs.slides.add_slide(prs.slide_layouts[_LAYOUT_TITLE_ONLY if uses_shapes else _LAYOUT_TITLE_AND_CONTENT])
    _fill_title(slide, data.get("title") or "", _SUCCESS_TEXT if is_closing else _TEXT_PRIMARY)
    _add_bar(slide, 0, 0, 0.14, _SLIDE_HEIGHT, accent)
    _add_bar(slide, _LEFT, _TITLE_TOP + _TITLE_HEIGHT + 0.08, 1.2, 0.05, accent)

    if uses_shapes:
        bottom = _add_example_box(slide, examples)
        if layout == "process":
            _add_steps(slide, bullets, bottom)
        else:
            _add_comparison(slide, columns, bottom)
        return slide

    top = _BODY_TOP
    if layout is None and body_text:
        # Freitextfolie: Text und Beispiele teilen sich ein Feld
        _fill_body(slide, top, [], examples, accent, text=body_text)
        return slide
    if layout == "code":
        top = _add_code(slide, body_text)
    elif body_text:
        has_body = bool(bullets or examples)
        top = _add_text_card(slide, body_text, layout, has_body)
    _fill_body(slide, top, bullets, examples, accent, numbering="alphaUcPeriod" if layout == "question" else None)
    return slide


def _fill_title(slide: Any, text: str, color: RGBColor) -> None:
    title = slide.placeholders[0]
    _place(title, _LEFT, _TITLE_TOP, _WIDTH, _TITLE_HEIGHT)
    tf = title.text_frame
    tf.word_wrap = True
    tf.vertical_anchor = MSO_ANCHOR.BOTTOM
    tf.margin_left = 0
    p = tf.paragraphs[0]
    p.alignment = PP_ALIGN.LEFT
    _add_text(p, text, _fit_size([text], (34, 32, 30, 28, 26, 24, 20), _WIDTH, _TITLE_HEIGHT), color, bold=True)


def _fill_body(
    slide: Any, top: float, bullets: list[str], examples: list[str], accent: RGBColor,
    *, text: str = "", numbering: str | None = None,
) -> None:
    body = slide.placeholders[1]
    if not (text or bullets or examples):
        body._element.getparent().remove(body._element)
        return

    height = _BODY_BOTTOM - top
    _place(body, _LEFT, top, _WIDTH, height)
    tf = body.text_frame
    tf.word_wrap = True
    tf.auto_size = MSO_AUTO_SIZE.TEXT_TO_FIT_SHAPE
    tf.margin_left = 0
    texts = ([text] if text else []) + bullets + [f"Bsp.: {example}" for example in examples]
    size = _fit_size(texts, _BODY_SIZES, _WIDTH - 0.5, height - 0.1)

    if text:
        for line in text.split("\n"):
            p = _next_paragraph(tf)
            _set_marker(p, None)
            _add_text(p, line, size, _TEXT_SECONDARY)
    for bullet in bullets:
        p = _next_paragraph(tf)
        _set_marker(p, accent, numbering)
        _add_text(p, bullet, size, _TEXT_SECONDARY)
    for i, example in enumerate(examples):
        _add_example_paragraph(tf, example, max(size - 2, _BODY_SIZES[-1]))
        if i == 0 and (text or bullets):
            tf.paragraphs[-1].space_before = Pt(_PARAGRAPH_SPACING)


# Definition, Aufgabe oder Frage als hervorgehobener Kasten; gibt zurück, wo der Rest beginnt.
def _add_text_card(slide: Any, text: str, layout: str | None, has_body: bool) -> float:
    max_height = 2.2 if has_body else _BODY_BOTTOM - _BODY_TOP
    size = _fit_size([text], _CARD_SIZES, _WIDTH - 0.6, max_height - 0.4)
    height = min(max_height, _text_height([text], size, _WIDTH - 0.6) + 0.4)
    top = _BODY_TOP if has_body else _BODY_TOP + (max_height - height) / 2
    card = _add_box(slide, _LEFT, top, _WIDTH, height, _PRIMARY_LIGHT, _PRIMARY_BORDER)
    tf = card.text_frame
    tf.vertical_anchor = MSO_ANCHOR.MIDDLE
    p = tf.paragraphs[0]
    p.alignment = PP_ALIGN.LEFT
    _add_text(p, text, size, _TEXT_PRIMARY, bold=layout == "question")
    return top + height + _GAP


def _add_code(slide: Any, code: str) -> float:
    lines = code.strip("\n").expandtabs(4).split("\n")
    longest = max(map(len, lines))
    size = next(
        (
            size for size in _CODE_SIZES
            if longest * size * _CODE_CHAR_WIDTH / 72 <= _WIDTH - 0.6
            and len(lines) * size * _LINE_HEIGHT / 72 <= _MAX_CODE_HEIGHT - 0.4
        ),
        _CODE_SIZES[-1],
    )
    height = len(lines) * size * _LINE_HEIGHT / 72 + 0.4
    box = _add_box(slide, _LEFT, _BODY_TOP, _WIDTH, height, _CODE_BG, _PRIMARY_BORDER)
    tf = box.text_frame
    tf.vertical_anchor = MSO_ANCHOR.MIDDLE
    for i, line in enumerate(lines):
        p = tf.paragraphs[0] if i == 0 else tf.add_paragraph()
        p.alignment = PP_ALIGN.LEFT
        _add_run(p, line, size, _TEXT_PRIMARY)
        p.runs[0].font.name = _CODE_FONT
    return _BODY_TOP + height + _GAP


def _add_example_box(slide: Any, examples: list[str]) -> float:
    if not examples:
        return _BODY_BOTTOM
    texts = [f"Bsp.: {example}" for example in examples]
    size = _fit_size(texts, (18, 16, 14, 12), _WIDTH - 0.6, 1.0)
    height = _text_height(texts, size, _WIDTH - 0.6) + 0.15
    box = _add_box(slide, _LEFT, _BODY_BOTTOM - height, _WIDTH, height, _EXAMPLE_BG)
    tf = box.text_frame
    tf.vertical_anchor = MSO_ANCHOR.MIDDLE
    for example in examples:
        _add_example_paragraph(tf, example, size)
        tf.paragraphs[-1].alignment = PP_ALIGN.LEFT
    tf.paragraphs[-1].space_after = Pt(0)
    return _BODY_BOTTOM - height - _GAP


# Schritte untereinander, die Nummern sind durch eine Linie verbunden
def _add_steps(slide: Any, steps: list[str], bottom: float) -> None:
    gap = 0.15
    badge = 0.55
    height = min(1.1, (bottom - _BODY_TOP + gap) / len(steps) - gap)
    text_left = _LEFT + badge + 0.3
    text_width = _LEFT + _WIDTH - text_left
    size = min(_fit_size([step], _CARD_SIZES, text_width - 0.6, height) for step in steps)
    first_center = _BODY_TOP + height / 2
    _add_bar(slide, _LEFT + badge / 2 - 0.02, first_center, 0.04, (len(steps) - 1) * (height + gap), _PRIMARY_BORDER)

    for i, step in enumerate(steps):
        top = _BODY_TOP + i * (height + gap)
        card = _add_box(slide, text_left, top, text_width, height, _PRIMARY_LIGHT)
        card.text_frame.vertical_anchor = MSO_ANCHOR.MIDDLE
        p = card.text_frame.paragraphs[0]
        p.alignment = PP_ALIGN.LEFT
        _add_text(p, step, size, _TEXT_PRIMARY)

        number = slide.shapes.add_shape(
            MSO_SHAPE.OVAL, Inches(_LEFT), Inches(top + (height - badge) / 2), Inches(badge), Inches(badge),
        )
        number.shadow.inherit = False
        number.fill.solid()
        number.fill.fore_color.rgb = _PRIMARY
        number.line.fill.background()
        number.text_frame.margin_left = number.text_frame.margin_right = Emu(0)
        p = number.text_frame.paragraphs[0]
        p.alignment = PP_ALIGN.CENTER
        _add_run(p, str(i + 1), 18, _WHITE, bold=True)


# Eine Tabelle, weil der n-te Punkt jeder Spalte dasselbe Kriterium behandelt
def _add_comparison(slide: Any, columns: list[dict], bottom: float) -> None:
    points = [column.get("points") or [] for column in columns]
    row_count = max(len(column_points) for column_points in points)
    header_height = 0.65
    row_height = min(1.0, (bottom - _BODY_TOP - header_height) / max(row_count, 1))
    cell_width = _WIDTH / len(columns)
    cells = [point for column_points in points for point in column_points]
    size = min((_fit_size([cell], (22, 20, 18, 16, 14, 12), cell_width - 0.4, row_height) for cell in cells), default=18)

    table = slide.shapes.add_table(
        row_count + 1, len(columns), Inches(_LEFT), Inches(_BODY_TOP), Inches(_WIDTH),
        Inches(header_height + row_count * row_height),
    ).table
    table.rows[0].height = Inches(header_height)
    for row in range(1, row_count + 1):
        table.rows[row].height = Inches(row_height)

    for c, column in enumerate(columns):
        for r in range(row_count + 1):
            cell = table.cell(r, c)
            cell.vertical_anchor = MSO_ANCHOR.MIDDLE
            cell.margin_left = cell.margin_right = Inches(0.2)
            cell.fill.solid()
            p = cell.text_frame.paragraphs[0]
            if r == 0:
                cell.fill.fore_color.rgb = _PRIMARY
                _add_text(p, column.get("heading") or "", 20, _WHITE, bold=True)
            else:
                cell.fill.fore_color.rgb = _PRIMARY_LIGHT if r % 2 == 0 else _WHITE
                _add_text(p, points[c][r - 1] if r <= len(points[c]) else "", size, _TEXT_PRIMARY)
