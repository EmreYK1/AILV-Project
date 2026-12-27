import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { SourceDocumentButton } from '../../components/shared';
import { triggerBlobDownload } from '../../utils/downloadUtils';

vi.mock('../../utils/downloadUtils', () => ({ triggerBlobDownload: vi.fn() }));

describe('SourceDocumentButton', () => {
  const pdf = new Blob(['%PDF']);
  const button = () => screen.getByRole('button', { name: 'Unterlage skript.pdf herunterladen' });

  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubGlobal('fetch', vi.fn());
    render(<SourceDocumentButton requestId="req-1" name="skript.pdf" />);
  });

  it('lädt das PDF des Auftrags unter seinem ursprünglichen Namen herunter', async () => {
    vi.mocked(fetch).mockResolvedValue({ ok: true, blob: async () => pdf } as Response);
    fireEvent.click(button());

    await waitFor(() => expect(triggerBlobDownload).toHaveBeenCalledWith(pdf, 'skript.pdf'));
    expect(fetch).toHaveBeenCalledWith(expect.stringMatching(/\/api\/archive\/req-1\/document$/), expect.anything());
  });

  it('zeigt eine Meldung, wenn das Herunterladen scheitert, und erlaubt einen neuen Versuch', async () => {
    vi.mocked(fetch).mockRejectedValue(new TypeError('Failed to fetch'));
    fireEvent.click(button());

    expect(await screen.findByRole('alert')).toBeInTheDocument();
    expect(button()).toBeEnabled();
    expect(triggerBlobDownload).not.toHaveBeenCalled();
  });
});
