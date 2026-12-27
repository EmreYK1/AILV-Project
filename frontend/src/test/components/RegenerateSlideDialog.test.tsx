import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { RegenerateSlideDialog } from '../../components/slides/RegenerateSlideDialog';
import { ApiError } from '../../error-handling/AppErrors';
import { regenerateSlide } from '../../services/slidesApi';
import type { SlideDraft } from '../../types/slides';

vi.mock('../../services/slidesApi', () => ({ regenerateSlide: vi.fn() }));

const slide: SlideDraft = {
  position: 2, slide_type: 'content', layout: 'bullets', title: 'Alte Folie', bullets: ['Alter Punkt'], examples: [],
};
const proposal: SlideDraft = { ...slide, title: 'Neue Folie', bullets: ['Neuer Punkt'], notes: 'Neue Notiz' };

function renderDialog() {
  const onAccept = vi.fn();
  const onClose = vi.fn();
  render(<RegenerateSlideDialog deckId="deck-1" slide={slide} onAccept={onAccept} onClose={onClose} />);
  return { onAccept, onClose };
}

const noteField = () => screen.getByLabelText(/Was hat nicht gepasst/);
const submit = () => fireEvent.click(screen.getByRole('button', { name: 'Neu generieren' }));

describe('RegenerateSlideDialog', () => {
  beforeEach(() => vi.clearAllMocks());

  it('zeigt beide Fassungen und übernimmt die neue erst auf Klick', async () => {
    vi.mocked(regenerateSlide).mockResolvedValue(proposal);
    const { onAccept } = renderDialog();

    fireEvent.change(noteField(), { target: { value: 'Mehr Praxis' } });
    submit();

    expect(within(await screen.findByRole('region', { name: 'Neue Fassung' })).getByText('Neuer Punkt')).toBeInTheDocument();
    expect(within(screen.getByRole('region', { name: 'Bisherige Folie' })).getByText('Alter Punkt')).toBeInTheDocument();
    expect(screen.getByText('Neue Notiz')).toBeInTheDocument();
    expect(regenerateSlide).toHaveBeenCalledWith('deck-1', slide, 'Mehr Praxis');
    expect(onAccept).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: 'Übernehmen' }));
    expect(onAccept).toHaveBeenCalledWith(proposal);
  });

  it('behält die Anmerkung für einen weiteren Versuch', async () => {
    vi.mocked(regenerateSlide).mockResolvedValue(proposal);
    renderDialog();
    fireEvent.change(noteField(), { target: { value: 'Mehr Praxis' } });
    submit();

    fireEvent.click(await screen.findByRole('button', { name: 'Anmerkung ändern' }));
    expect(noteField()).toHaveValue('Mehr Praxis');
  });

  it('zeigt einen Fehler und lässt einen neuen Versuch zu', async () => {
    vi.mocked(regenerateSlide).mockRejectedValue(new ApiError('raw', 502, 'llm_api_error'));
    renderDialog();
    submit();

    expect(await screen.findByText(/KI-Dienst ist momentan nicht verfügbar/)).toBeInTheDocument();
    await waitFor(() => expect(screen.getByRole('button', { name: 'Neu generieren' })).toBeEnabled());
  });
});
