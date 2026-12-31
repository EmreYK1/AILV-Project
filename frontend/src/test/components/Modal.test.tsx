import { useState } from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { ConfirmDialog, Modal } from '../../components/shared';

function DialogExample() {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isConfirmOpen, setIsConfirmOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setIsModalOpen(true)}>Öffnen</button>
      <Modal isOpen={isModalOpen} title="Deck" onClose={() => setIsModalOpen(false)}>
        <button type="button" onClick={() => setIsConfirmOpen(true)}>Löschen</button>
        <button type="button" disabled>Gesperrt</button>
      </Modal>
      <ConfirmDialog
        isOpen={isConfirmOpen}
        title="Wirklich löschen?"
        description="Das Deck wird entfernt."
        confirmLabel="Endgültig löschen"
        onConfirm={vi.fn()}
        onCancel={() => setIsConfirmOpen(false)}
      />
    </>
  );
}

function openWithFocus(name: string): HTMLElement {
  const trigger = screen.getByRole('button', { name });
  trigger.focus();
  fireEvent.click(trigger);
  return trigger;
}

const pressKey = (key: string, shiftKey = false) =>
  fireEvent.keyDown(document.activeElement ?? document.body, { key, shiftKey });

describe('Fokus und Tastatur in Dialogen', () => {
  it('setzt den Fokus beim Öffnen in den Dialog und beim Schließen zurück', () => {
    render(<DialogExample />);
    const trigger = openWithFocus('Öffnen');

    expect(screen.getByRole('dialog', { name: 'Deck' })).toHaveFocus();

    fireEvent.click(screen.getByRole('button', { name: 'Modal schließen' }));
    expect(trigger).toHaveFocus();
  });

  it('gibt den Fokus auch zurück, wenn ein Feld ihn beim Öffnen übernimmt', () => {
    const renderWith = (isOpen: boolean) => (
      <>
        <button type="button">Auslöser</button>
        <Modal isOpen={isOpen} title="Speichern" onClose={vi.fn()}>
          <input aria-label="Name" autoFocus />
        </Modal>
      </>
    );
    const { rerender } = render(renderWith(false));
    screen.getByRole('button', { name: 'Auslöser' }).focus();

    rerender(renderWith(true));
    expect(screen.getByLabelText('Name')).toHaveFocus();

    rerender(renderWith(false));
    expect(screen.getByRole('button', { name: 'Auslöser' })).toHaveFocus();
  });

  it('hält Tab und Shift+Tab im Dialog und überspringt gesperrte Knöpfe', () => {
    render(<DialogExample />);
    openWithFocus('Öffnen');
    const first = screen.getByRole('button', { name: 'Modal schließen' });
    const last = screen.getByRole('button', { name: 'Löschen' });

    pressKey('Tab');
    expect(first).toHaveFocus();
    pressKey('Tab', true);
    expect(last).toHaveFocus();
    pressKey('Tab');
    expect(first).toHaveFocus();
  });

  it('schließt mit Escape nur den obersten Dialog', () => {
    render(<DialogExample />);
    openWithFocus('Öffnen');
    const deleteButton = openWithFocus('Löschen');

    pressKey('Escape');
    expect(screen.queryByText('Wirklich löschen?')).not.toBeInTheDocument();
    expect(screen.getByRole('dialog', { name: 'Deck' })).toBeInTheDocument();
    expect(deleteButton).toHaveFocus();

    pressKey('Escape');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('sperrt das Scrollen im Hintergrund, bis alle Dialoge geschlossen sind', () => {
    render(<DialogExample />);
    openWithFocus('Öffnen');
    openWithFocus('Löschen');

    pressKey('Escape');
    expect(document.body.style.overflow).toBe('hidden');
    pressKey('Escape');
    expect(document.body.style.overflow).toBe('');
  });

  it('bleibt während einer laufenden Aktion trotz Escape offen', () => {
    const onCancel = vi.fn();
    render(
      <ConfirmDialog isOpen isLoading title="Löschen" description="" confirmLabel="Löschen" onConfirm={vi.fn()} onCancel={onCancel} />
    );

    pressKey('Escape');
    expect(onCancel).not.toHaveBeenCalled();
  });
});
