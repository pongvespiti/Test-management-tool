import { describe, expect, it } from '@jest/globals';
import type { CatalogImportComparison } from '@tmt/shared';
import { catalogImportDiff } from './catalog-import-result.js';

describe('catalogImportDiff', () => {
  it('gives the added models their ids, in the changes, the warnings and the summary', () => {
    const known = { code: 'ACK**D', modelId: 3 };
    const comparison = {
      changes: [
        { kind: 'function', groupName: 'Mode', name: 'Cool' },
        { kind: 'added', code: 'acu**x', modelId: null, refNo: null },
        { kind: 'missing', ...known },
      ],
      warnings: [
        { kind: 'cell_blank', code: 'ACU**X', modelId: null },
        { kind: 'cell_blank', ...known },
        { kind: 'cell_blank', code: 'ACW**H', modelId: null },
      ],
    } as unknown as Pick<CatalogImportComparison, 'changes' | 'warnings'>;
    const diff = catalogImportDiff(comparison, [{ id: 8, code: 'ACU**X', refNo: 12 }]);
    expect(diff.changes).toMatchObject([
      { kind: 'function' },
      { modelId: 8, refNo: 'FAM-12' },
      known,
    ]);
    expect(diff.warnings).toMatchObject([{ modelId: 8 }, known, { modelId: null }]);
    expect(diff.summary.find((l) => l.kind === 'models_added')).toEqual({
      kind: 'models_added',
      count: 1,
      where: [{ text: 'acu**x', modelId: 8 }],
    });
  });
});
