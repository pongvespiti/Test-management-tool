import { describe, expect, it } from '@jest/globals';
import {
  catalogClassRow,
  catalogPeriodRow,
  catalogSetRow,
} from '../../../test/unit/catalog-fixtures.js';
import { createPrismaMock } from '../../../test/unit/prisma-mock.js';
import type { Tx } from '../../prisma/prisma.service.js';
import { linkedSetsOf, moveRuns, usedSetOf } from './catalog-run-links.js';

const runWith = (id: number) => ({ configurationId: id, configuration: catalogSetRow(id) });

describe('the sets of a class that only its runs have', () => {
  const cls = catalogClassRow(25, {
    periods: [catalogPeriodRow(1, 1, null)],
    runs: [runWith(1), runWith(3)],
  });

  it('leaves out those of a period', () => {
    expect(linkedSetsOf(cls).map((set) => set.id)).toEqual([3]);
  });

  it('counts them as used', () => {
    expect(usedSetOf(cls, 1)?.id).toBe(1);
    expect(usedSetOf(cls, 3)?.id).toBe(3);
    expect(usedSetOf(cls, 4)).toBeNull();
    expect(usedSetOf(cls, null)).toBeNull();
  });
});

describe('moveRuns', () => {
  const row = (runId: number, swIndoor: string, label: 'develop' | 'final', rest = {}) => ({
    runId,
    swIndoor,
    swOutdoor: '',
    eepromIndoor: '',
    eepromOutdoor: '',
    label,
    ...rest,
  });
  const move = async (runs: object[], label: 'develop' | 'final') => {
    const { db } = createPrismaMock();
    db.runConfiguration.findMany.mockResolvedValue(runs as never);
    await moveRuns(db as unknown as Tx, 7, [25], 1, catalogSetRow(3, { label }));
    return db.runConfiguration.updateMany.mock.calls.map(([args]) => args);
  };

  it('says who corrected a run, and clears it when the run is back at the IDs read in it', async () => {
    const calls = await move([row(5, 'SW-1', 'final'), row(6, 'SW-3', 'final')], 'final');
    expect(calls).toEqual([
      {
        where: { runId: { in: [5] } },
        data: {
          configurationId: 3,
          label: 'final',
          correctedById: 7,
          correctedAt: expect.any(Date),
        },
      },
      {
        where: { runId: { in: [6] } },
        data: { configurationId: 3, label: 'final', correctedById: null, correctedAt: null },
      },
    ]);
  });

  it('does not take a place that was not read for a difference', async () => {
    const [call] = await move([row(5, '', 'develop', { swOutdoor: '' })], 'develop');
    expect(call!.data).toMatchObject({ correctedById: null });
  });

  it('turns Final into Develop, never the other way', async () => {
    const down = await move([row(5, 'SW-1', 'final')], 'develop');
    expect(down[0]!.data).toMatchObject({ label: 'develop' });
    const up = await move([row(5, 'SW-1', 'develop')], 'final');
    expect(up[0]!.data).toMatchObject({ label: 'develop' });
  });

  it('touches no run when only the start was corrected', async () => {
    const { db } = createPrismaMock();
    await moveRuns(db as unknown as Tx, 7, [25], 3, catalogSetRow(3));
    expect(db.runConfiguration.updateMany).not.toHaveBeenCalled();
  });
});
