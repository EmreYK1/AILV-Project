// Formel in LaTeX zwischen Dollarzeichen. Geldbeträge wie "$20 und $30" oder "$10 bis US$ 20" sind keine.
// Gleiche Regel wie in backend/app/services/slide_text.py
const FORMULA_PATTERN = /\$(?!\s|\d[^$\\^_=]*\s[A-Za-zÄÖÜäöüß]{2})([^$\n]+?)(?<!\s)\$(?!\d)/;

export interface TextPart {
  text: string;
  isFormula: boolean;
}

export const splitFormulas = (text: string): TextPart[] =>
  text
    .split(FORMULA_PATTERN)
    .map((part, index) => ({ text: part, isFormula: index % 2 === 1 }))
    .filter((part) => part.text);
