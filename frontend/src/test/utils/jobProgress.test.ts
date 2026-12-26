import { describe, expect, it } from 'vitest';
import { getJobPart, getJobProgress } from '../../utils/jobProgress';

describe('jobProgress', () => {
  it('steigt über alle Teile an, statt je Teil bei 0 zu beginnen', () => {
    const steps = [1, 2, 3].flatMap((batchCurrent) =>
      [0, 33, 66, 100].map((progress) => getJobProgress({ progress, batchCurrent, batchTotal: 3 }))
    );
    expect(steps).toEqual([0, 11, 22, 33, 33, 44, 55, 66, 66, 77, 88, 100]);
  });

  it('übernimmt den Fortschritt ohne Aufteilung unverändert', () => {
    expect(getJobProgress({ progress: 40, batchCurrent: 0, batchTotal: 1 })).toBe(40);
  });

  it('nennt den Teil nur bei mehreren Teilen', () => {
    expect(getJobPart({ progress: 0, batchCurrent: 2, batchTotal: 5 })).toBe('Teil 2 von 5');
    expect(getJobPart({ progress: 0, batchCurrent: 0, batchTotal: 5 })).toBe('Teil 1 von 5');
    expect(getJobPart({ progress: 0, batchCurrent: 1, batchTotal: 1 })).toBeNull();
  });
});
