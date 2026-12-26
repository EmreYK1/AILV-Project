import { fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { PdfUpload } from '../../components/shared';
import { uploadPdf } from '../../services/uploadApi';

vi.mock('../../services/uploadApi', () => ({ uploadPdf: vi.fn() }));

const pdf = new File(['%PDF'], 'skript.pdf', { type: 'application/pdf' });

function Form() {
  const [text, setText] = useState<string | undefined>('');
  return (
    <>
      <PdfUpload extractedText={text} onExtractedText={setText} />
      <button type="button" onClick={() => setText(undefined)}>Entfernen</button>
    </>
  );
}

describe('PdfUpload', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(uploadPdf).mockResolvedValue({ extracted_text: 'Text', was_truncated: true } as never);
    render(<Form />);
  });

  const input = () => document.querySelector<HTMLInputElement>('#pdf-upload')!;
  const zone = () => screen.getByRole('button', { name: 'PDF-Datei hochladen' });

  it('zeigt nach dem Entfernen den Ausgangszustand und nimmt dieselbe Datei erneut an', async () => {
    fireEvent.change(input(), { target: { files: [pdf] } });
    expect(await screen.findByText('skript.pdf')).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent('gekürzt');

    fireEvent.click(screen.getByRole('button', { name: 'Entfernen' }));
    expect(zone()).toHaveTextContent('PDF hierher ziehen oder klicken');
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
    expect(input().value).toBe('');

    fireEvent.change(input(), { target: { files: [pdf] } });
    expect(await screen.findByText('skript.pdf')).toBeInTheDocument();
    expect(uploadPdf).toHaveBeenCalledTimes(2);
  });

  it('lädt eine abgelegte PDF-Datei hoch', async () => {
    fireEvent.drop(zone(), { dataTransfer: { files: [pdf] } });
    expect(await screen.findByText('skript.pdf')).toBeInTheDocument();
  });

  it('meldet eine abgelegte Datei, die kein PDF ist', () => {
    const image = new File(['x'], 'bild.png', { type: 'image/png' });
    fireEvent.drop(zone(), { dataTransfer: { files: [image] } });
    expect(screen.getByRole('alert')).toHaveTextContent('Nur PDF-Dateien sind erlaubt.');
    expect(uploadPdf).not.toHaveBeenCalled();
  });
});
