import { describe, expect, it } from '@jest/globals';
import {
  appSupportHistoryValues,
  appSupportHistoryWords,
  appSupportStateOfHistory,
  appVersionHistoryChanges,
  appVersionHistoryValues,
  appVersionRetiredChange,
  type CatalogHistoryValues,
} from '../src';

const v = (id: number, name: string) => ({ id, name });
const v10 = v(1, '1.0');
const v11 = v(2, '1.1');
const v12 = v(3, '1.2');

const supported = (version = v10) => appSupportHistoryValues({ status: 'supported', version });
const planned = (version = v11) => appSupportHistoryValues({ status: 'planned', version });
const notPlanned = appSupportHistoryValues({ status: 'not_planned', version: null });

describe('the history values of an app support', () => {
  it('copies the version with its key of that time, and is null for Not set', () => {
    expect(appSupportHistoryValues(null)).toBeNull();
    expect(planned()).toEqual({
      status: 'planned',
      appVersion: { id: 2, name: '1.1', sortKey: '0001.0001.0000.0000' },
    });
    expect(notPlanned).toEqual({ status: 'not_planned', appVersion: null });
  });

  it('reads the state back', () => {
    expect(appSupportStateOfHistory(null)).toBeNull();
    expect(appSupportStateOfHistory(planned())).toEqual({ status: 'planned', versionId: 2 });
    expect(appSupportStateOfHistory(notPlanned)).toEqual({
      status: 'not_planned',
      versionId: null,
    });
  });
});

/** Rows of one model, oldest first; `id` counts up from `first`. */
function rows(values: (CatalogHistoryValues | null)[], entityId = 10, first = 1) {
  return values.slice(1).map((after, i) => ({
    id: first + i,
    at: `2026-01-${String(i + 1).padStart(2, '0')}T00:00:00.000Z`,
    entityType: 'app_support' as const,
    entityId,
    before: values[i]!,
    after,
  }));
}

const words = (values: (CatalogHistoryValues | null)[]) => {
  const entries = rows(values);
  const found = appSupportHistoryWords(entries.toReversed());
  return entries.map((e) => found.get(e.id));
};

describe('appSupportHistoryWords', () => {
  it('reads the story of a plan that moved', () => {
    expect(words([null, notPlanned, planned(v10), planned(v12), planned(v11)])).toEqual([
      'set_not_planned',
      'first_plan',
      'moved_later',
      'moved_earlier',
    ]);
  });

  it('calls only the oldest plan of a model the first one', () => {
    expect(words([null, planned(), null, planned()])).toEqual([
      'first_plan',
      'cleared',
      'planned_for',
    ]);
    expect(words([null, planned(), notPlanned, planned()])).toEqual([
      'first_plan',
      'plan_changed',
      'planned_for',
    ]);
    expect(words([null, supported(), planned(), supported(v11), planned(v12)])).toEqual([
      'set_supported',
      'first_plan',
      'confirmed',
      'planned_for',
    ]);
  });

  it('names corrections and a plan that was dropped', () => {
    expect(words([null, supported(), notPlanned, supported(), supported(v11)])).toEqual([
      'set_supported',
      'corrected',
      'corrected',
      'corrected',
    ]);
    expect(words([null, planned(v11), supported(v10)])).toEqual(['first_plan', 'plan_changed']);
  });

  it('keeps each model apart and leaves other rows out', () => {
    const entries = [
      ...rows([null, planned()], 10, 1),
      ...rows([null, planned()], 11, 2),
      { ...rows([null, { retired: true }], 10, 3)[0]!, entityType: 'model' as const },
    ];
    expect([...appSupportHistoryWords(entries)].toSorted()).toEqual([
      [1, 'first_plan'],
      [2, 'first_plan'],
    ]);
  });
});

const version = { name: '1.1', targetOn: '2027-01-20', releasedOn: null, note: null };

describe('the history of a version', () => {
  it('holds every value under versionName when it is created or deleted', () => {
    expect(appVersionHistoryValues(version)).toEqual({
      versionName: '1.1',
      targetOn: '2027-01-20',
      releasedOn: null,
      note: null,
    });
  });

  it('writes one row per changed value, each saying which version it is', () => {
    expect(appVersionHistoryChanges(version, { targetOn: '2027-03-31', note: undefined })).toEqual([
      {
        before: { versionName: '1.1', targetOn: '2027-01-20' },
        after: { versionName: '1.1', targetOn: '2027-03-31' },
      },
    ]);
    expect(appVersionHistoryChanges(version, { ...version })).toEqual([]);
  });

  it('shows old and new name on the rename row only', () => {
    expect(
      appVersionHistoryChanges(version, { name: '1.2', releasedOn: '2027-01-01', note: 'x' }),
    ).toEqual([
      { before: { versionName: '1.1' }, after: { versionName: '1.2' } },
      {
        before: { versionName: '1.2', releasedOn: null },
        after: { versionName: '1.2', releasedOn: '2027-01-01' },
      },
      { before: { versionName: '1.2', note: null }, after: { versionName: '1.2', note: 'x' } },
    ]);
  });

  it('says which version was retired or restored', () => {
    expect(appVersionRetiredChange('1.1', true)).toEqual({
      before: { versionName: '1.1', retired: false },
      after: { versionName: '1.1', retired: true },
    });
  });
});
