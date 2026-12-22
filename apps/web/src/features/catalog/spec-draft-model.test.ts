import { describe, expect, it } from '@jest/globals';
import type { CatalogModelSpecsDTO } from '@tmt/shared';
import { catalogSpecMap } from '@tmt/shared';
import {
  chooseSpecValue,
  parseSpecDraft,
  pendingSpecChanges,
  rebaseSpecDraft,
  serializeSpecDraft,
  staleSpecCells,
  type SpecDraft,
} from './spec-draft-model';
import { makeFunction } from './test-fixtures';

const data: CatalogModelSpecsDTO = {
  modelId: 7,
  functions: [makeFunction(1, 'Eco'), makeFunction(2, 'Sleep')],
  specs: [{ functionId: 1, controlPath: 'app', value: 'read_write' }],
};
const stored = catalogSpecMap(data.specs);
const empty: SpecDraft = new Map();

describe('spec draft', () => {
  it('keeps what the person saw, and drops a cell chosen back to it', () => {
    let draft = chooseSpecValue(empty, stored, 1, 'app', 'read_only');
    draft = chooseSpecValue(draft, stored, 1, 'app', 'not_supported');
    expect([...draft.values()]).toEqual([
      { functionId: 1, controlPath: 'app', value: 'not_supported', seen: 'read_write' },
    ]);
    expect(chooseSpecValue(draft, stored, 1, 'app', 'read_write').size).toBe(0);
  });

  it('survives the browser and ignores what is broken', () => {
    const draft = chooseSpecValue(empty, stored, 2, 'remote', 'read_only');
    expect(parseSpecDraft(serializeSpecDraft(draft))).toEqual(draft);
    expect(serializeSpecDraft(empty)).toBeNull();
    for (const raw of [null, 'no json', '{}', '[{"functionId":"x"}]'])
      expect(parseSpecDraft(raw).size).toBe(0);
  });

  it('sends only changes of functions that are still there', () => {
    let draft = chooseSpecValue(empty, stored, 2, 'app', 'read_only');
    draft = chooseSpecValue(draft, stored, 9, 'app', 'read_only');
    expect(pendingSpecChanges(draft, data, stored).map((c) => c.functionId)).toEqual([2]);
    const same = catalogSpecMap([{ functionId: 2, controlPath: 'app', value: 'read_only' }]);
    expect(pendingSpecChanges(draft, data, same)).toEqual([]);
  });

  it('finds the cells somebody else changed and puts mine on top', () => {
    const cells = [...chooseSpecValue(empty, stored, 1, 'app', 'read_only').values()];
    const newest = catalogSpecMap([{ functionId: 1, controlPath: 'app', value: 'not_supported' }]);
    expect(staleSpecCells(cells, newest)).toEqual([{ ...cells[0], now: 'not_supported' }]);
    expect(staleSpecCells(cells, stored)).toEqual([]);
    expect([...rebaseSpecDraft(cells, newest).values()]).toEqual([
      { functionId: 1, controlPath: 'app', value: 'read_only', seen: 'not_supported' },
    ]);
  });
});
