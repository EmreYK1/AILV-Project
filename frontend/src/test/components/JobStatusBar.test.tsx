import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { JobStatusBar } from '../../components/shared/JobStatusBar';
import type { ActiveJob } from '../../context/JobContext';

const context = vi.hoisted(() => ({ activeJob: null as unknown, dismissJob: vi.fn() }));
vi.mock('../../context/JobContext', () => ({ useJobContext: () => context }));

const job: ActiveJob = {
  jobId: 'job-1', jobType: 'generate_questions', courseIds: [], status: 'running', progress: 40,
  batchCurrent: 1, batchTotal: 1, batchRetrying: false, stageLabel: 'Fragen werden erstellt',
  resultData: null, errorMessage: null, isReconnecting: false,
};

function renderBar(patch: Partial<ActiveJob>): void {
  context.activeJob = { ...job, ...patch };
  render(<MemoryRouter><JobStatusBar /></MemoryRouter>);
}

describe('JobStatusBar', () => {
  it('zeigt während eines Ausfalls, dass die Verbindung wiederhergestellt wird', () => {
    renderBar({ isReconnecting: true });
    expect(screen.getByText('Verbindung wird wiederhergestellt …')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Ergebnis schließen' })).not.toBeInTheDocument();
  });

  it('zeigt den Fortschritt des ganzen Auftrags und den laufenden Teil', () => {
    renderBar({ batchCurrent: 2, batchTotal: 5, progress: 50 });
    expect(screen.getByText('30%')).toBeInTheDocument();
    expect(screen.getByText('Teil 2 von 5')).toBeInTheDocument();
    expect(screen.getByText('Fragen werden erstellt')).toBeInTheDocument();
  });

  it('lässt sich nach Abschluss schließen', () => {
    renderBar({ status: 'completed' });
    fireEvent.click(screen.getByRole('button', { name: 'Ergebnis schließen' }));
    expect(context.dismissJob).toHaveBeenCalledOnce();
  });
});
