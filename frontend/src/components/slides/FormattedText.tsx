import { useMemo } from 'react';
import katex from 'katex';
import 'katex/dist/katex.min.css';
import { splitFormulas } from '../../utils/formulaText';

function renderFormula(latex: string): string | null {
  try {
    return katex.renderToString(latex, { strict: 'ignore' });
  } catch (error) {
    if (error instanceof katex.ParseError) return null;
    throw error;
  }
}

export function FormattedText({ text }: { text: string }) {
  const parts = useMemo(
    () => splitFormulas(text).map((part) => ({ ...part, html: part.isFormula ? renderFormula(part.text) : null })),
    [text]
  );

  return (
    <>
      {parts.map((part, index) => {
        // KaTeX maskiert den Text selbst; Links und eigenes HTML sind ohne trust gesperrt.
        if (part.html) return <span key={index} dangerouslySetInnerHTML={{ __html: part.html }} />;
        return part.isFormula ? `$${part.text}$` : part.text;
      })}
    </>
  );
}
