// Blendet eine Erfolgsmeldung nach kurzer Zeit wieder aus.
import { useEffect } from 'react';
import { NOTICE_DISPLAY_TIME } from '../../constants/appConstants';

export function useAutoDismiss(notice: string | boolean | null, dismiss: () => void): void {
  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(dismiss, NOTICE_DISPLAY_TIME);
    return () => clearTimeout(timer);
  }, [notice]);
}
