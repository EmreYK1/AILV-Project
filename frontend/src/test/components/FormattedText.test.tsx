import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { FormattedText } from '../../components/shared/FormattedText';

const renderText = (text: string) => render(<p><FormattedText text={text} /></p>).container;

describe('FormattedText', () => {
  it('setzt Formeln und lässt den Text daneben stehen', () => {
    const container = renderText('Es gilt $\\frac{a}{b}$ immer');

    expect(container.querySelectorAll('.katex mfrac')).toHaveLength(1);
    expect(container.textContent).toMatch(/^Es gilt .* immer$/);
  });

  it.each(['\\frac{P(A \\cap B)}{P(B)}', 'P(A) \\cdot P(B)'])('setzt eine Formel auch ohne Dollarzeichen: %s', (text) => {
    expect(renderText(text).querySelectorAll('.katex')).toHaveLength(1);
  });

  it.each(['C:\\log\\in', '\\d+\\w', 'Der Befehl \\frac setzt einen Bruch'])('lässt Text mit Backslash unverändert: %s', (text) => {
    const container = renderText(text);
    expect(container.querySelector('.katex')).toBeNull();
    expect(container.textContent).toBe(text);
  });

  it.each(['Karten kosten $20 und $30', 'Von $10 bis US$ 20', 'Nur ein $ Zeichen'])('zeigt Geldbeträge als Text: %s', (text) => {
    const container = renderText(text);
    expect(container.querySelector('.katex')).toBeNull();
    expect(container.textContent).toBe(text);
  });

  it('zeigt fehlerhafte Formeln unverändert als Text', () => {
    const container = renderText('Fehler: $\\frac{1}$ und $\\unbekannt{x}$');
    expect(container.querySelector('.katex')).toBeNull();
    expect(container.textContent).toBe('Fehler: $\\frac{1}$ und $\\unbekannt{x}$');
  });

  it('führt kein HTML und keine Links aus Formeln aus', () => {
    const container = renderText('$\\href{javascript:alert(1)}{x} <img src=x>$');
    expect(container.querySelector('a, img')).toBeNull();
  });
});
