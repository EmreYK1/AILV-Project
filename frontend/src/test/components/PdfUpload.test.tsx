import { fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { PdfUpload } from '../../components/shared';
import { ApiError } from '../../error-handling/AppErrors';
import { uploadPdf } from '../../services/uploadApi';
import { triggerBlobDownload } from '../../utils/downloadUtils';

vi.mock('../../services/uploadApi', () => ({ uploadPdf: vi.fn() }));
vi.mock('../../utils/downloadUtils', () => ({ triggerBlobDownload: vi.fn() }));

const pdf = new File(['%PDF'], 'skript.pdf', { type: 'application/pdf' });
const MAX_PDF_SIZE = 20 * 1024 * 1024;

function pdfOfSize(size: number): File {
  const file = new File(['%PDF'], 'buch.pdf', { type: 'application/pdf' });
  Object.defineProperty(file, 'size', { value: size });
  return file;
}

function Form() {
  const [text, setText] = useState<string | undefined>('');
  const [documentId, setDocumentId] = useState<string>();
  return (
    <>
      <PdfUpload extractedText={text} onExtractedText={(value, id) => { setText(value); setDocumentId(id); }} />
      <output data-testid="context">{text}</output>
      <output data-testid="document">{documentId}</output>
    </>
  );
}

describe('PdfUpload', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(uploadPdf).mockResolvedValue({ filename: 'skript.pdf', char_count: 11, extracted_text: 'Inhalt', document_id: 'doc-1' });
    render(<Form />);
  });

  const input = () => document.querySelector<HTMLInputElement>('#pdf-upload')!;
  const zone = () => screen.getByRole('button', { name: /^PDF-Datei hochladen$|herunterladen$/ });
  const upload = (file: File) => fireEvent.change(input(), { target: { files: [file] } });

  it('zeigt nach dem Entfernen den Ausgangszustand und nimmt dieselbe Datei erneut an', async () => {
    upload(pdf);
    expect(await screen.findByText('skript.pdf')).toBeInTheDocument();
    expect(screen.getByTestId('context')).toHaveTextContent('Inhalt');
    expect(screen.getByTestId('document')).toHaveTextContent('doc-1');

    fireEvent.click(screen.getByRole('button', { name: 'PDF entfernen' }));
    expect(zone()).toHaveTextContent('PDF hierher ziehen oder klicken');
    expect(screen.getByTestId('context')).toBeEmptyDOMElement();
    expect(screen.getByTestId('document')).toBeEmptyDOMElement();
    expect(input().value).toBe('');

    upload(pdf);
    expect(await screen.findByText('skript.pdf')).toBeInTheDocument();
    expect(uploadPdf).toHaveBeenCalledTimes(2);
  });

  it('lädt beim Klick auf das übernommene PDF genau die hochgeladene Datei herunter', async () => {
    const openPicker = vi.spyOn(input(), 'click');
    fireEvent.click(zone());
    expect(openPicker).toHaveBeenCalledTimes(1);
    expect(triggerBlobDownload).not.toHaveBeenCalled();

    upload(pdf);
    fireEvent.click(await screen.findByRole('button', { name: 'skript.pdf herunterladen' }));

    expect(triggerBlobDownload).toHaveBeenCalledWith(pdf, 'skript.pdf');
    expect(openPicker).toHaveBeenCalledTimes(1);
  });

  it('öffnet mit „Anderes PDF wählen“ die Dateiauswahl', async () => {
    const openPicker = vi.spyOn(input(), 'click');
    upload(pdf);
    fireEvent.click(await screen.findByRole('button', { name: 'Anderes PDF wählen' }));

    expect(openPicker).toHaveBeenCalledTimes(1);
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

  it('lehnt eine zu große Datei ab, ohne sie hochzuladen', async () => {
    upload(pdfOfSize(MAX_PDF_SIZE + 1));
    expect(screen.getByRole('alert')).toHaveTextContent('Diese Datei ist zu groß. Erlaubt sind höchstens 20 MB.');
    expect(uploadPdf).not.toHaveBeenCalled();

    upload(pdfOfSize(MAX_PDF_SIZE));
    expect(await screen.findByText('buch.pdf')).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('erklärt, wenn ein PDF zu viel Text enthält, und behält das bisherige PDF', async () => {
    upload(pdf);
    await screen.findByText('skript.pdf');
    vi.mocked(uploadPdf).mockRejectedValue(new ApiError('too long', 422, 'upload_text_too_long'));

    upload(pdfOfSize(100));

    expect(await screen.findByRole('alert')).toHaveTextContent('Dieses PDF enthält zu viel Text. Erlaubt sind höchstens 50.000 Zeichen.');
    expect(zone()).toHaveTextContent('skript.pdf');
    expect(screen.getByTestId('context')).toHaveTextContent('Inhalt');
  });

  it('meldet ein PDF ohne lesbaren Text', async () => {
    vi.mocked(uploadPdf).mockResolvedValue({ filename: 'scan.pdf', char_count: 0, extracted_text: '' });
    upload(pdf);

    expect(await screen.findByRole('alert')).toHaveTextContent('In diesem PDF wurde kein Text gefunden.');
    expect(zone()).toHaveTextContent('PDF hierher ziehen oder klicken');
  });
});
