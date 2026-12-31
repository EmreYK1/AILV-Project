import type { ActiveJob } from '../context/JobContext';

type JobBatches = Pick<ActiveJob, 'progress' | 'batchCurrent' | 'batchTotal'>;

// Das Backend meldet den Fortschritt je Teil, angezeigt wird der des ganzen Auftrags.
export function getJobProgress({ progress, batchCurrent, batchTotal }: JobBatches): number {
  const finishedBatches = Math.max(batchCurrent - 1, 0);
  const total = Math.floor((finishedBatches * 100 + progress) / Math.max(batchTotal, 1));
  return Math.min(100, Math.max(0, total));
}

export function getJobPart({ batchCurrent, batchTotal }: JobBatches): string | null {
  return batchTotal > 1 ? `Teil ${Math.max(batchCurrent, 1)} von ${batchTotal}` : null;
}
