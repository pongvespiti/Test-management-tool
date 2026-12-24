import { describe, expect, it } from '@jest/globals';
import {
  appSupportRow,
  appVersionRow,
  supportModelRow,
} from '../../../test/unit/catalog-fixtures.js';
import { assertAllowed, plannedChanges, staleModels } from './app-support-rules.js';

const v11 = appVersionRow(11, '1.1');
const released = appVersionRow(10, '1.0', { releasedOn: new Date('2026-01-10T00:00:00Z') });
const planned = (id: number, version = v11) =>
  supportModelRow(id, appSupportRow(id, 'planned', version));
const stamp = appSupportRow(1, 'not_planned').updatedAt.toISOString();

describe('staleModels', () => {
  it('compares the updatedAt of the app support, null for Not set', () => {
    const models = [planned(1), planned(2), supportModelRow(3), supportModelRow(4)];
    const seen = [
      { modelId: 1, updatedAt: stamp },
      { modelId: 2, updatedAt: null },
      { modelId: 3, updatedAt: null },
      { modelId: 4, updatedAt: stamp },
    ];
    expect(staleModels(models, seen).map((m) => m.id)).toEqual([2, 4]);
  });
});

describe('plannedChanges', () => {
  it('leaves out the models that are at the target', () => {
    const changes = plannedChanges([planned(1), supportModelRow(2)], {
      status: 'planned',
      versionId: 11,
    });
    expect(changes.map((c) => [c.model.id, c.action])).toEqual([[2, 'created']]);
  });
});

describe('assertAllowed', () => {
  const check = (
    models: Parameters<typeof plannedChanges>[0],
    after: Parameters<typeof plannedChanges>[1],
    version: typeof v11 | null,
    reason?: string,
  ) => assertAllowed(plannedChanges(models, after), after, version, reason);
  const code = (run: () => void) => {
    try {
      run();
    } catch (e) {
      return (e as { code: string }).code;
    }
    return null;
  };

  it('refuses a version that does not fit, before it asks for a reason', () => {
    const after = { status: 'supported', versionId: 11 } as const;
    expect(code(() => check([planned(1, released)], after, v11))).toBe(
      'CATALOG_VERSION_NOT_RELEASED',
    );
    expect(
      code(() => check([supportModelRow(1)], { status: 'planned', versionId: 10 }, released)),
    ).toBe('CATALOG_VERSION_RELEASED');
  });

  it('reports a retired version first, whatever the order of the models', () => {
    const retired = appVersionRow(12, '1.2', { retiredAt: new Date('2026-02-01T00:00:00Z') });
    const after = { status: 'supported', versionId: 12 } as const;
    // The first one confirms its plan (allowed for a retired version, but it was never released).
    const models = [planned(1, retired), supportModelRow(2)];
    expect(code(() => check(models, after, retired))).toBe('CATALOG_VERSION_RETIRED');
  });

  it('asks for a reason when one of the changes needs it', () => {
    const after = { status: 'planned', versionId: 11 } as const;
    const models = [supportModelRow(1), supportModelRow(2, appSupportRow(2, 'not_planned'))];
    expect(code(() => check(models, after, v11))).toBe('CATALOG_REASON_REQUIRED');
    expect(code(() => check(models, after, v11, 'Why'))).toBeNull();
    expect(code(() => check([supportModelRow(1)], after, v11))).toBeNull();
  });
});
