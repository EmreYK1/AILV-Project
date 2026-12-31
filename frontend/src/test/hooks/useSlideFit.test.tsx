import { render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { useSlideFit } from '../../hooks/slides/useSlideFit';
import type { SlideDraft } from '../../types/slides';

const slide: SlideDraft = { position: 1, title: 'Titel', bullets: [], examples: [], slide_type: 'content' };

function Frame({ isEditing = false, current = slide }: { isEditing?: boolean; current?: SlideDraft }) {
  const ref = useSlideFit<HTMLDivElement>(current, isEditing);
  return <div ref={ref} data-testid="frame" />;
}

// jsdom misst nichts: 1600 px breite Folie, deren Höhe mit der Schrift schrumpft
function mockSlideSize(fullHeight: number) {
  vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockReturnValue(1600);
  vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockImplementation(function (this: HTMLElement) {
    return fullHeight * Number(this.style.getPropertyValue('--slide-fit') || 1);
  });
}

const getFit = () => screen.getByTestId('frame').style.getPropertyValue('--slide-fit');

describe('useSlideFit', () => {
  afterEach(() => vi.restoreAllMocks());

  it('lässt die Schrift groß, wenn der Text auf die Folie passt', () => {
    mockSlideSize(900);
    render(<Frame />);
    expect(getFit()).toBe('1');
  });

  it('verkleinert die Schrift, bis der Text auf die Folie passt', () => {
    mockSlideSize(1100);
    render(<Frame />);
    expect(getFit()).toBe('0.80');
  });

  it('verkleinert höchstens auf die Hälfte, damit der Text lesbar bleibt', () => {
    mockSlideSize(5000);
    render(<Frame />);
    expect(getFit()).toBe('0.50');
  });

  it('behält die Größe beim Bearbeiten', () => {
    mockSlideSize(1100);
    const { rerender } = render(<Frame />);
    mockSlideSize(1500);
    rerender(<Frame isEditing current={{ ...slide, title: 'Längerer Titel' }} />);
    expect(getFit()).toBe('0.80');
  });
});
