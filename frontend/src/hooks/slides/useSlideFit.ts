import { useLayoutEffect, useRef } from 'react';
import type { SlideDraft } from '../../types/slides';

const MIN_FIT = 0.5;
const FIT_STEP = 0.05;

// Verkleinert die Schrift über --slide-fit, bis der Text auf die 16:9-Folie passt.
// Beim Bearbeiten bleibt die Größe stehen, damit der Text beim Tippen nicht springt.
export function useSlideFit<T extends HTMLElement>(slide: SlideDraft, isEditing = false) {
  const frameRef = useRef<T>(null);

  useLayoutEffect(
    function shrinkTextToFit() {
      const frame = frameRef.current;
      if (!frame || isEditing) return;

      let fit = 1;
      frame.style.setProperty('--slide-fit', '1');
      while (fit > MIN_FIT && frame.offsetHeight > (frame.offsetWidth * 9) / 16 + 1) {
        fit -= FIT_STEP;
        frame.style.setProperty('--slide-fit', fit.toFixed(2));
      }
    },
    [slide, isEditing]
  );

  return frameRef;
}
