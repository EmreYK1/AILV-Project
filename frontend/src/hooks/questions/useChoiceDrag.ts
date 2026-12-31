// Verschiebt Antwortmöglichkeiten am Griff: mit Maus und Finger oder mit den Pfeiltasten.
import { useState, type CSSProperties, type KeyboardEvent, type PointerEvent } from 'react';
import { flushSync } from 'react-dom';

const ROW_SELECTOR = '.question-choice-item';
const SLIDE_DURATION_MS = 160;

interface Drag {
  index: number;
  grabOffset: number; // Abstand des Zeigers vom oberen Rand der Zeile
  shift: number; // so weit hängt das Feld gerade neben seinem Platz
}

function getRows(grip: HTMLElement): HTMLElement[] {
  const list = grip.closest(ROW_SELECTOR)?.parentElement;
  return [...(list?.querySelectorAll<HTMLElement>(ROW_SELECTOR) ?? [])];
}

// Getauscht wird, sobald das gezogene Feld die Nachbarzeile zur Hälfte verdeckt.
function findTargetIndex(rows: HTMLElement[], from: number, top: number): number {
  const bottom = top + rows[from].offsetHeight;
  const middle = (index: number) => {
    const { top, height } = rows[index].getBoundingClientRect();
    return top + height / 2;
  };
  let target = from;
  while (target < rows.length - 1 && bottom > middle(target + 1)) target += 1;
  while (target > 0 && top < middle(target - 1)) target -= 1;
  return target;
}

function slideIntoPlace(row: HTMLElement, fromShift: number): void {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  row.querySelector('.question-choice-content')?.animate(
    [{ transform: `translateY(${fromShift}px)` }, { transform: 'none' }],
    { duration: SLIDE_DURATION_MS, easing: 'ease-out' },
  );
}

export function useChoiceDrag(onMove: (from: number, to: number) => void) {
  const [drag, setDrag] = useState<Drag | null>(null);

  function getGripProps(index: number) {
    return {
      onPointerDown(event: PointerEvent<HTMLButtonElement>) {
        if (event.button !== 0) return;
        event.currentTarget.setPointerCapture(event.pointerId);
        const { top } = getRows(event.currentTarget)[index].getBoundingClientRect();
        setDrag({ index, grabOffset: event.clientY - top, shift: 0 });
      },
      onPointerMove(event: PointerEvent<HTMLButtonElement>) {
        if (!drag) return;
        const rows = getRows(event.currentTarget);
        const { index: from, grabOffset } = drag;
        const draggedHeight = rows[from].offsetHeight;
        const [first, last] = [rows[0], rows[rows.length - 1]].map((row) => row.getBoundingClientRect().top);
        const top = Math.min(Math.max(event.clientY - grabOffset, first), last);
        const to = findTargetIndex(rows, from, top);

        // Sofort zeichnen, damit die verdrängten Antworten von ihrem alten Platz aus gleiten.
        flushSync(() => {
          if (to !== from) onMove(from, to);
          setDrag({ index: to, grabOffset, shift: top - rows[to].getBoundingClientRect().top });
        });
        for (let row = Math.min(from, to); row <= Math.max(from, to); row += 1) {
          if (row !== to) slideIntoPlace(rows[row], to > from ? draggedHeight : -draggedHeight);
        }
      },
      onLostPointerCapture(event: PointerEvent<HTMLButtonElement>) {
        if (!drag) return;
        slideIntoPlace(getRows(event.currentTarget)[drag.index], drag.shift);
        setDrag(null);
      },
      onKeyDown(event: KeyboardEvent<HTMLButtonElement>) {
        if (event.key !== 'ArrowUp' && event.key !== 'ArrowDown') return;
        event.preventDefault();
        const to = event.key === 'ArrowUp' ? index - 1 : index + 1;
        const target = getRows(event.currentTarget)[to];
        if (!target) return;
        onMove(index, to);
        target.querySelector<HTMLElement>('.question-choice-grip')?.focus();
      },
    };
  }

  function getDragStyle(index: number): CSSProperties | undefined {
    return drag?.index === index ? { transform: `translateY(${drag.shift}px)` } : undefined;
  }

  return { draggedIndex: drag?.index ?? null, getGripProps, getDragStyle };
}
