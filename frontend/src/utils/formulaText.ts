// Formel in LaTeX zwischen Dollarzeichen. Geldbeträge wie "$20 und $30" oder "$10 bis US$ 20" sind keine.
// Gleiche Regel wie in backend/app/services/slide_text.py
const FORMULA_PATTERN = /\$(?!\s|\d[^$\\^_=]*\s[A-Za-zÄÖÜäöüß]{2})([^$\n]+?)(?<!\s)\$(?!\d)/;

// Die KI lässt die Dollarzeichen manchmal weg, wenn ein ganzer Text nur aus einer Formel besteht.
const COMMAND_PATTERN =
  /\\(?:d?frac|sqrt|cdot|times|sum|prod|int|lim|log|ln|sin|cos|tan|cap|cup|mid|in|leq?|geq?|neq|approx|equiv|infty|subseteq|rightarrow|Rightarrow|pm|partial|nabla|forall|exists|overline|bar|hat|vec|binom|alpha|beta|gamma|delta|varepsilon|epsilon|theta|lambda|mu|pi|rho|sigma|varphi|phi|omega|Delta|Sigma|Omega|mathbb|begin)(?![A-Za-z])/;
const NOT_A_WORD_PATTERN = /\\(?:text|mathrm|operatorname|begin|end)\{[^}]*\}|\\[A-Za-z]+/g;

const isBareFormula = (text: string): boolean =>
  COMMAND_PATTERN.test(text) &&
  !/[A-Za-z]:\\|[$\n]/.test(text) &&
  !/[A-Za-zÄÖÜäöüß]{3}/.test(text.replace(NOT_A_WORD_PATTERN, ''));

export interface TextPart {
  text: string;
  isFormula: boolean;
}

export function splitFormulas(text: string): TextPart[] {
  if (isBareFormula(text)) return [{ text, isFormula: true }];
  return text
    .split(FORMULA_PATTERN)
    .map((part, index) => ({ text: part, isFormula: index % 2 === 1 }))
    .filter((part) => part.text);
}

export const hasFormula = (text: string): boolean => splitFormulas(text).some((part) => part.isFormula);
