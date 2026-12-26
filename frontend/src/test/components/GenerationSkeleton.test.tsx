import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { GenerationSkeleton } from '../../components/shared';

describe('GenerationSkeleton', () => {
  it('zeigt Arbeitsschritt, Teil und Fortschritt', () => {
    render(<GenerationSkeleton progress={46} stageLabel="Inhalte werden generiert" part="Teil 2 von 5" />);
    expect(screen.getByRole('status', { name: 'Inhalte werden generiert · Teil 2 von 5' })).toBeInTheDocument();
    expect(screen.getByText('46%')).toBeInTheDocument();
  });

  it('nennt keine feste Schrittzahl, weil die Faktenprüfung einen Schritt ergänzt', () => {
    render(<GenerationSkeleton progress={75} stageLabel="Quellenbelege werden geprüft" part={null} />);
    expect(screen.getByRole('status', { name: 'Quellenbelege werden geprüft' })).toBeInTheDocument();
  });
});
