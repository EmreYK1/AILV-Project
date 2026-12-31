// src/components/shared/Modal.tsx
// Wiederverwendbarer Modal-Container: Overlay, Header mit Titel + Close-Button,
// ESC-Taste schließt, Klick aufs Overlay schließt. Body wird als children übergeben.

import type { ReactNode } from 'react';
import { X } from 'lucide-react';
import { useDialog } from '../../hooks/shared/useDialog';

interface ModalProps {
  isOpen: boolean;
  title: string;
  titleAction?: ReactNode; // Knopf neben dem Titel
  onClose: () => void;
  children: ReactNode;
  closeOnOverlayClick?: boolean;
  closeOnEscape?: boolean;
  labelledById?: string;
  size?: 'default' | 'large';
  variant?: 'default' | 'result'; // result: generierte Fragen oder Folien
}

export function Modal({
  isOpen,
  title,
  titleAction,
  onClose,
  children,
  closeOnOverlayClick = true,
  closeOnEscape = true,
  labelledById = 'modal-title',
  size = 'default',
  variant = 'default',
}: ModalProps) {
  const dialogRef = useDialog(isOpen, closeOnEscape ? onClose : undefined);

  if (!isOpen) return null;

  const classNames = ['questions-modal'];
  if (size === 'large') classNames.push('questions-modal--large');
  if (variant === 'result') classNames.push('result-colors');

  return (
    <div
      ref={dialogRef}
      tabIndex={-1}
      className="questions-modal-overlay"
      role="dialog"
      aria-modal="true"
      aria-labelledby={labelledById}
      onClick={closeOnOverlayClick ? onClose : undefined}
    >
      <div
        className={classNames.join(' ')}
        onClick={(event) => event.stopPropagation()}
      >
        <div className="questions-modal-header">
          <h2 id={labelledById}>{title}</h2>
          {titleAction}
          <button
            type="button"
            className="icon-button questions-modal-close"
            aria-label="Modal schließen"
            onClick={onClose}
          >
            <X aria-hidden="true" />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}
