// Fragt nach, bevor ungespeicherte Änderungen verloren gehen.
import { useEffect, useState } from 'react';
import { useBlocker } from 'react-router-dom';

export function useUnsavedChanges(hasChanges: boolean) {
  const blocker = useBlocker(
    ({ currentLocation, nextLocation }) => hasChanges && currentLocation.pathname !== nextLocation.pathname
  );
  const [pendingAction, setPendingAction] = useState<(() => void) | null>(null);

  useEffect(
    function warnBeforeClosingTab() {
      if (!hasChanges) return;

      function handleBeforeUnload(event: BeforeUnloadEvent): void {
        event.preventDefault();
      }

      window.addEventListener('beforeunload', handleBeforeUnload);
      return () => window.removeEventListener('beforeunload', handleBeforeUnload);
    },
    [hasChanges]
  );

  // Für Wechsel innerhalb einer Seite; Navigationen fängt der Blocker ab.
  function confirmBefore(action: () => void): void {
    if (hasChanges) {
      setPendingAction(() => action);
    } else {
      action();
    }
  }

  function discardChanges(): void {
    pendingAction?.();
    setPendingAction(null);
    blocker.proceed?.();
  }

  function keepEditing(): void {
    setPendingAction(null);
    blocker.reset?.();
  }

  return {
    confirmBefore,
    dialogProps: {
      isOpen: pendingAction !== null || blocker.state === 'blocked',
      title: 'Änderungen verwerfen?',
      description: 'Ihre Änderungen sind noch nicht gespeichert und gehen sonst verloren.',
      confirmLabel: 'Verwerfen',
      cancelLabel: 'Weiter bearbeiten',
      onConfirm: discardChanges,
      onCancel: keepEditing,
    },
  };
}
