// Tastatur- und Fokussteuerung für modale Dialoge (Modal und ConfirmDialog).
import { useEffect, useRef, type RefObject } from 'react';
import { ESCAPE_KEY } from '../../constants/appConstants';

const FOCUSABLE_SELECTOR = ['a[href]', 'button', 'input', 'select', 'textarea', 'summary', '[tabindex]']
  .map((selector) => `${selector}:not(:disabled)`)
  .join(', ');

// Offene Dialoge in der Reihenfolge des Öffnens; nur der oberste reagiert auf die Tastatur.
const openDialogs: HTMLElement[] = [];

function isTopDialog(dialog: HTMLElement): boolean {
  return openDialogs[openDialogs.length - 1] === dialog;
}

function keepFocusInside(dialog: HTMLElement, event: KeyboardEvent): void {
  const focusable = [...dialog.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)].filter(
    (element) => element.tabIndex >= 0
  );
  if (focusable.length === 0) {
    event.preventDefault();
    return;
  }

  const first = focusable[0];
  const last = focusable[focusable.length - 1];
  const active = document.activeElement;
  const isOutside = active === dialog || !dialog.contains(active);

  if (event.shiftKey && (isOutside || active === first)) {
    event.preventDefault();
    last.focus();
  } else if (!event.shiftKey && (isOutside || active === last)) {
    event.preventDefault();
    first.focus();
  }
}

export function useDialog(isOpen: boolean, onEscape?: () => void): RefObject<HTMLDivElement> {
  const dialogRef = useRef<HTMLDivElement>(null);
  const previousFocusRef = useRef<Element | null>(null);
  const onEscapeRef = useRef(onEscape);
  onEscapeRef.current = onEscape;

  // Schon beim Rendern merken, denn autoFocus verschiebt den Fokus noch vor dem Effekt.
  if (!isOpen) {
    previousFocusRef.current = null;
  } else if (!previousFocusRef.current) {
    previousFocusRef.current = document.activeElement;
  }

  useEffect(
    function controlOpenDialog() {
      const dialog = dialogRef.current;
      if (!isOpen || !dialog) return;

      const previousFocus = previousFocusRef.current;
      openDialogs.push(dialog);
      document.body.style.overflow = 'hidden';
      if (!dialog.contains(document.activeElement)) {
        dialog.focus();
      }

      function handleKeyDown(event: KeyboardEvent): void {
        if (!dialog || !isTopDialog(dialog)) return;
        if (event.key === ESCAPE_KEY) {
          onEscapeRef.current?.();
        } else if (event.key === 'Tab') {
          keepFocusInside(dialog, event);
        }
      }

      document.addEventListener('keydown', handleKeyDown);
      return function releaseDialog() {
        document.removeEventListener('keydown', handleKeyDown);
        const wasTopDialog = isTopDialog(dialog);
        openDialogs.splice(openDialogs.indexOf(dialog), 1);
        if (openDialogs.length === 0) {
          document.body.style.overflow = '';
        }
        if (wasTopDialog && previousFocus instanceof HTMLElement) {
          previousFocus.focus();
        }
      };
    },
    [isOpen]
  );

  return dialogRef;
}
