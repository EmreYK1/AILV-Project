import { render, screen, fireEvent, within } from '@testing-library/react';
import { describe, it, expect, vi } from 'vitest';
import { SlidesPreview } from '../../components/slides';
import type { SlideDraft } from '../../types/slides';

const mockSlides: SlideDraft[] = Array.from({ length: 12 }, (_, index) => ({
  position: index + 1,
  slide_type: 'content',
  title: `Titel Folie ${index + 1}`,
  bullets: [`Bullet ${index + 1}.1`, `Bullet ${index + 1}.2`],
  examples: [],
}));

// Die Folientexte stehen auch in den Miniaturen der Übersicht.
const currentSlide = () => within(screen.getByRole('group'));

describe('SlidesPreview Component', () => {
  it('startet auf Folie 1', () => {
    render(<SlidesPreview slides={mockSlides} />);

    expect(screen.getByText(/Folie 1 von 12/i)).toBeInTheDocument();
  });

  it('navigiert mit Weiter zur nächsten Folie', () => {
    render(<SlidesPreview slides={mockSlides} />);

    const nextButton = screen.getByRole('button', { name: /Weiter/i });

    fireEvent.click(nextButton);

    expect(screen.getByText(/Folie 2 von 12/i)).toBeInTheDocument();
  });

  it('navigiert mit Zurück zur vorherigen Folie', () => {
    render(<SlidesPreview slides={mockSlides} />);

    fireEvent.click(screen.getByRole('button', { name: /Weiter/i }));
    const previousButton = screen.getByRole('button', { name: /Zurück/i });
    fireEvent.click(previousButton);

    expect(screen.getByText(/Folie 1 von 12/i)).toBeInTheDocument();
  });

  it('deaktiviert Zurück auf der ersten Folie', () => {
    render(<SlidesPreview slides={mockSlides} />);

    expect(screen.getByRole('button', { name: /Zurück/i })).toBeDisabled();
  });

  it('deaktiviert Weiter auf der letzten Folie', () => {
    render(<SlidesPreview slides={mockSlides} />);

    const nextButton = screen.getByRole('button', { name: /Weiter/i });

    for (let index = 1; index < mockSlides.length; index += 1) {
      fireEvent.click(nextButton);
    }

    expect(screen.getByText(/Folie 12 von 12/i)).toBeInTheDocument();
    expect(nextButton).toBeDisabled();
  });

  it('navigiert mit Pfeiltasten', () => {
    render(<SlidesPreview slides={mockSlides} />);

    fireEvent.keyDown(window, { key: 'ArrowRight' });
    expect(screen.getByText(/Folie 2 von 12/i)).toBeInTheDocument();

    fireEvent.keyDown(window, { key: 'ArrowLeft' });
    expect(screen.getByText(/Folie 1 von 12/i)).toBeInTheDocument();
  });

  it('springt über die Folienübersicht zur gewählten Folie', () => {
    render(<SlidesPreview slides={mockSlides} />);

    fireEvent.click(screen.getByRole('button', { name: 'Zu Folie 5 springen' }));

    expect(screen.getByRole('heading', { name: 'Titel Folie 5' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Zu Folie 5 springen' })).toHaveAttribute('aria-current', 'true');
    expect(screen.getByRole('button', { name: 'Zu Folie 1 springen' })).not.toHaveAttribute('aria-current');
  });

  it('zeigt Titel und Bullets getrennt an', () => {
    render(<SlidesPreview slides={mockSlides} />);
  
    expect(screen.getByRole('heading', { name: 'Titel Folie 1' })).toHaveClass('slides-preview__title');
    expect(screen.getByRole('list')).toHaveClass('slides-preview__bullets');
    expect(currentSlide().getByText('Bullet 1.1')).toBeInTheDocument();
  });

  it('zeigt bei Bullet-Folien weder Absatz noch Freitextfeld', () => {
    render(<SlidesPreview slides={mockSlides} isEditing />);

    expect(document.querySelector('.slides-preview__body-text')).toBeNull();
    expect(screen.queryByLabelText('Freitext')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Punkt hinzufügen' })).toBeInTheDocument();
  });
});

describe('SlidesPreview Component – Freitext', () => {
  const freetextSlides: SlideDraft[] = [
    {
      position: 1,
      slide_type: 'content',
      title: 'Freitextfolie',
      bullets: [],
      body_text: 'Erster Absatz.\nZweiter Absatz.',
      examples: ['Ein Beispiel'],
    },
  ];

  it('zeigt body_text als Absatz statt der Bullet-Liste', () => {
    render(<SlidesPreview slides={freetextSlides} />);

    const paragraph = document.querySelector('.slides-preview__body-text');
    expect(paragraph?.tagName).toBe('P');
    expect(paragraph?.textContent).toBe('Erster Absatz.\nZweiter Absatz.');
    expect(document.querySelector('.slides-preview__bullets')).toBeNull();
    expect(currentSlide().getByText('Ein Beispiel')).toBeInTheDocument();
  });

  it('zeigt im Bearbeitungsmodus ein Textfeld ohne „Punkt hinzufügen“', () => {
    render(<SlidesPreview slides={freetextSlides} isEditing />);

    expect(screen.getByLabelText('Freitext')).toHaveValue('Erster Absatz.\nZweiter Absatz.');
    expect(screen.queryByRole('button', { name: /Punkt hinzufügen/ })).not.toBeInTheDocument();
  });

  it('ruft onSlideChange mit neuem body_text auf', () => {
    const onSlideChange = vi.fn();
    render(<SlidesPreview slides={freetextSlides} isEditing onSlideChange={onSlideChange} />);

    fireEvent.change(screen.getByLabelText('Freitext'), { target: { value: 'Neuer Text' } });

    expect(onSlideChange).toHaveBeenCalledWith(0, {
      ...freetextSlides[0],
      body_text: 'Neuer Text',
    });
  });
});

describe('SlidesPreview Component – Folienarten', () => {
  const slide = (fields: Partial<SlideDraft>): SlideDraft => ({
    position: 1, slide_type: 'content', title: 'Indizes', bullets: [], examples: [], ...fields,
  });
  const comparison = slide({
    layout: 'comparison',
    columns: [
      { heading: 'B-Baum', points: ['Sortiert', 'Bereiche möglich'] },
      { heading: 'Hash', points: ['Unsortiert'] },
    ],
  });

  function renderEditor(edited: SlideDraft) {
    const onSlideChange = vi.fn();
    render(<SlidesPreview slides={[edited]} isEditing onSlideChange={onSlideChange} />);
    return () => onSlideChange.mock.lastCall?.[1] as SlideDraft;
  }

  it('zeigt Definition und Merkmale zusammen', () => {
    render(<SlidesPreview slides={[slide({
      layout: 'definition', body_text: 'Ein Index ist eine Hilfsstruktur.', bullets: ['Beschleunigt Suchen'],
    })]} />);

    expect(currentSlide().getByText('Ein Index ist eine Hilfsstruktur.')).toBeInTheDocument();
    expect(currentSlide().getByText('Beschleunigt Suchen')).toBeInTheDocument();
  });

  it.each([
    ['process' as const, ['1', '2']],
    ['question' as const, ['A', 'B']],
  ])('nummeriert die Punkte bei %s', (layout, markers) => {
    render(<SlidesPreview slides={[slide({ layout, bullets: ['Erstens', 'Zweitens'] })]} />);

    const items = currentSlide().getAllByRole('listitem');
    expect(items.map((item) => item.firstElementChild?.textContent)).toEqual(markers);
  });

  it('zeigt einen Vergleich als Tabelle mit gleich vielen Zeilen', () => {
    render(<SlidesPreview slides={[comparison]} />);

    const rows = within(currentSlide().getByRole('table')).getAllByRole('row');
    expect(rows.map((row) => Array.from(row.children, (cell) => cell.textContent))).toEqual([
      ['B-Baum', 'Hash'], ['Sortiert', 'Unsortiert'], ['Bereiche möglich', ''],
    ]);
  });

  it('bearbeitet Überschriften und Zellen eines Vergleichs', () => {
    const lastSlide = renderEditor(comparison);

    fireEvent.change(screen.getByLabelText('Überschrift Spalte 2'), { target: { value: 'Hash-Index' } });
    expect(lastSlide().columns?.[1].heading).toBe('Hash-Index');

    fireEvent.change(screen.getByLabelText('Spalte 2, Zeile 2'), { target: { value: 'Nur Gleichheit' } });
    expect(lastSlide().columns?.map((column) => column.points)).toEqual([
      ['Sortiert', 'Bereiche möglich'], ['Unsortiert', 'Nur Gleichheit'],
    ]);
  });

  it('löscht und ergänzt Zeilen in allen Spalten', () => {
    const lastSlide = renderEditor(comparison);

    fireEvent.click(screen.getAllByRole('button', { name: 'Zeile löschen' })[0]);
    expect(lastSlide().columns?.map((column) => column.points)).toEqual([['Bereiche möglich'], ['']]);

    fireEvent.click(screen.getByRole('button', { name: 'Zeile hinzufügen' }));
    expect(lastSlide().columns?.map((column) => column.points.length)).toEqual([3, 3]);
  });

  it('zeigt die Notizen der aktuellen Folie neben der Folie', () => {
    render(<SlidesPreview slides={[slide({ notes: 'An der Tafel erklären.' }), slide({ position: 2 })]} />);

    const notes = within(screen.getByRole('complementary', { name: 'Sprechernotizen' }));
    expect(notes.getByText('An der Tafel erklären.')).toBeInTheDocument();
    expect(currentSlide().queryByText('An der Tafel erklären.')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Weiter/ }));
    expect(notes.getByText('Zu dieser Folie gibt es keine Notizen.')).toBeInTheDocument();
  });

  it('blendet das Notizfeld bei Decks ohne Notizen erst beim Bearbeiten ein', () => {
    const { rerender } = render(<SlidesPreview slides={mockSlides} />);
    expect(screen.queryByRole('complementary')).not.toBeInTheDocument();

    const onSlideChange = vi.fn();
    rerender(<SlidesPreview slides={mockSlides} isEditing onSlideChange={onSlideChange} />);
    fireEvent.change(screen.getByLabelText('Notizen zu dieser Folie'), { target: { value: 'Neu' } });
    expect(onSlideChange).toHaveBeenCalledWith(0, { ...mockSlides[0], notes: 'Neu' });
  });
});
