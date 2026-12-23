import { describe, expect, it } from '@jest/globals';
import { catalogSpecKey, type CatalogMatrixModelDTO, type CatalogSpecValue } from '@tmt/shared';
import {
  bulkCellKey,
  bulkPayload,
  planBulk,
  renewSnapshot,
  takeSnapshot,
  tallyValues,
} from './bulk-spec-model';
import { matrixLayout, MODEL_COLUMN } from './matrix-columns';

const model = (id: number, value?: CatalogSpecValue) =>
  ({
    id,
    code: `ACU${id}X`,
    specs: value ? [{ functionId: 1, controlPath: 'app', value }] : [],
  }) as unknown as CatalogMatrixModelDTO;
const snapshot = takeSnapshot([model(1, 'read_write'), model(2), model(3, 'read_only')], []);
const choices = new Map([[catalogSpecKey(1, 'app'), 'read_write' as const]]);
const plan = () => planBulk(snapshot, [1], ['app', 'remote'], choices);

describe('plan of a spec of several models', () => {
  it('splits changes from cells that are the same, and leaves a kept path alone', () => {
    const { writes, same } = plan();
    expect(writes.map((c) => [c.modelId, c.seen])).toEqual([
      [2, 'unknown'],
      [3, 'read_only'],
    ]);
    expect(same.map((c) => c.modelId)).toEqual([1]);
  });

  it('sends the same cells and not the unticked ones', () => {
    const sent = bulkPayload(plan(), new Set([bulkCellKey(plan().writes[0]!)]));
    expect(sent.map((c) => c.modelId)).toEqual([3, 1]);
  });

  it('counts the values, and renews only the stale cells', () => {
    expect(tallyValues(snapshot, 1, 'app').get('unknown')).toBe(1);
    const renewed = renewSnapshot(snapshot, [
      { modelId: 2, functionId: 1, controlPath: 'app', value: 'not_supported' },
    ]);
    expect(renewed.models[1]!.specs.get(catalogSpecKey(1, 'app'))).toBe('not_supported');
    expect(renewed.models[0]).toBe(snapshot.models[0]);
  });
});

const layout = (boxWidth: number, selectable: boolean) =>
  matrixLayout({
    groups: [],
    pinned: [MODEL_COLUMN],
    showFound: false,
    boxWidth,
    total: 3,
    selectable,
  });

describe('model column with tick boxes', () => {
  it('is wider, and still pinned in a window of a phone', () => {
    expect(layout(0, false).pinnedWidth).toBe(176);
    expect(layout(326, true).pinnedWidth).toBe(192);
    expect(layout(300, true).noRoomFor(MODEL_COLUMN)).toBe(true);
  });
});
