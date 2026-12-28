import { describe, expect, it } from '@jest/globals';
import {
  appSupportChange,
  appSupportChoices,
  appSupportChoicesForAll,
  appSupportFace,
  appSupportNeedsReason,
  appSupportVersionError,
  type AppSupportState,
} from '../src';

const supported = (versionId: number): AppSupportState => ({ status: 'supported', versionId });
const planned = (versionId: number): AppSupportState => ({ status: 'planned', versionId });
const notPlanned: AppSupportState = { status: 'not_planned', versionId: null };
const notSet: AppSupportState = null;

describe('appSupportChange', () => {
  it.each([
    [notSet, notSet],
    [supported(1), supported(1)],
    [planned(2), planned(2)],
    [notPlanned, notPlanned],
  ])('sees no change from %j to %j', (before, after) => {
    expect(appSupportChange(before, after)).toEqual({
      kind: 'unchanged',
      needsReason: false,
      action: null,
    });
  });

  it.each([
    [notSet, supported(1), 'first_set', false, 'created'],
    [notSet, planned(2), 'first_set', false, 'created'],
    [notSet, notPlanned, 'first_set', false, 'created'],
    [planned(2), supported(2), 'confirm', false, 'confirmed'],
    [planned(2), planned(3), 'moved', true, 'updated'],
    [notPlanned, planned(2), 'new_plan', true, 'updated'],
    [supported(1), planned(2), 'new_plan', true, 'updated'],
    [supported(2), planned(2), 'new_plan', true, 'updated'],
    [planned(2), notPlanned, 'plan_dropped', true, 'updated'],
    [planned(2), supported(1), 'plan_dropped', true, 'updated'],
    [supported(1), notPlanned, 'correction', true, 'updated'],
    [notPlanned, supported(1), 'correction', true, 'updated'],
    [supported(1), supported(2), 'correction', true, 'updated'],
    [supported(1), notSet, 'cleared', true, 'deleted'],
    [planned(2), notSet, 'cleared', true, 'deleted'],
    [notPlanned, notSet, 'cleared', true, 'deleted'],
  ])('reads %j to %j as %s', (before, after, kind, needsReason, action) => {
    expect(appSupportChange(before, after)).toEqual({ kind, needsReason, action });
  });
});

describe('appSupportNeedsReason', () => {
  it('asks for a reason when one of the models needs it', () => {
    expect(appSupportNeedsReason([notSet, planned(2)], supported(2))).toBe(false);
    expect(appSupportNeedsReason([notSet, planned(1)], planned(2))).toBe(true);
    expect(appSupportNeedsReason([planned(2)], planned(2))).toBe(false);
  });
});

const released = { releasedOn: '2026-01-01', retired: false };
const open = { releasedOn: null, retired: false };
const releasedRetired = { releasedOn: '2026-01-01', retired: true };
const openRetired = { releasedOn: null, retired: true };

describe('appSupportVersionError', () => {
  it('takes Planned for an open version and Supported since a released one', () => {
    expect(appSupportVersionError(notSet, planned(2), open)).toBeNull();
    expect(appSupportVersionError(notSet, supported(1), released)).toBeNull();
    expect(appSupportVersionError(planned(2), notPlanned, null)).toBeNull();
    expect(appSupportVersionError(planned(2), notSet, null)).toBeNull();
  });

  it('refuses the others', () => {
    expect(appSupportVersionError(notSet, planned(1), released)).toBe('CATALOG_VERSION_RELEASED');
    expect(appSupportVersionError(notSet, supported(2), open)).toBe('CATALOG_VERSION_NOT_RELEASED');
    expect(appSupportVersionError(notSet, planned(2), openRetired)).toBe('CATALOG_VERSION_RETIRED');
    expect(appSupportVersionError(notSet, supported(1), releasedRetired)).toBe(
      'CATALOG_VERSION_RETIRED',
    );
    expect(appSupportVersionError(notSet, planned(1), releasedRetired)).toBe(
      'CATALOG_VERSION_RETIRED',
    );
  });

  it('confirms a plan of a retired version that had been released, not one that had not', () => {
    expect(appSupportVersionError(planned(1), supported(1), releasedRetired)).toBeNull();
    expect(appSupportVersionError(planned(2), supported(2), openRetired)).toBe(
      'CATALOG_VERSION_NOT_RELEASED',
    );
  });

  it('does not check a model that stays as it is', () => {
    expect(appSupportVersionError(planned(1), planned(1), releasedRetired)).toBeNull();
    expect(appSupportVersionError(supported(1), supported(1), releasedRetired)).toBeNull();
  });
});

const version = (id: number, name: string, releasedOn: string | null, retired = false) => ({
  id,
  name,
  releasedOn,
  retired,
});
const list = [
  version(4, '1.2', null),
  version(1, '0.9', '2025-01-01'),
  version(3, '1.1', null),
  version(2, '1.0', '2026-01-01'),
  version(5, '0.8', '2024-01-01', true),
  version(6, '1.3', null, true),
];
const ids = (choices: { planned: { id: number }[]; supported: { id: number }[] }) => ({
  planned: choices.planned.map((v) => v.id),
  supported: choices.supported.map((v) => v.id),
});

describe('appSupportChoices', () => {
  it('offers open versions to plan and released ones as supported since', () => {
    expect(ids(appSupportChoices(notSet, list))).toEqual({ planned: [3, 4], supported: [1, 2] });
  });

  it('lets a value the model has stay, also retired', () => {
    expect(ids(appSupportChoices(supported(5), list)).supported).toEqual([5, 1, 2]);
    expect(ids(appSupportChoices(planned(6), list))).toEqual({
      planned: [3, 4, 6],
      supported: [1, 2],
    });
  });

  it('offers to confirm a plan of a released version, retired or not', () => {
    expect(ids(appSupportChoices(planned(2), list))).toEqual({
      planned: [2, 3, 4],
      supported: [1, 2],
    });
    expect(ids(appSupportChoices(planned(5), list)).supported).toEqual([5, 1, 2]);
  });
});

describe('appSupportChoicesForAll', () => {
  const choices = (...currents: AppSupportState[]) => ids(appSupportChoicesForAll(currents, list));

  it('is that of one model when there is one, and of Not set when there is none', () => {
    expect(choices(planned(5))).toEqual(ids(appSupportChoices(planned(5), list)));
    expect(choices()).toEqual(ids(appSupportChoices(notSet, list)));
  });

  it('offers only what every model can take', () => {
    const usual = { planned: [3, 4], supported: [1, 2] };
    expect(choices(planned(2), planned(5), supported(5))).toEqual(usual);
    expect(choices(planned(2), planned(3))).toEqual(usual);
    expect(choices(planned(5), planned(5)).supported).toEqual([5, 1, 2]);
  });
});

describe('appSupportFace', () => {
  const at = (status: 'supported' | 'planned', releasedOn: string | null) => ({
    status,
    version: { releasedOn },
  });

  it('has five faces', () => {
    expect(appSupportFace(null)).toBe('not_set');
    expect(appSupportFace({ status: 'not_planned', version: null })).toBe('not_planned');
    expect(appSupportFace(at('supported', '2026-01-01'))).toBe('supported');
    expect(appSupportFace(at('planned', null))).toBe('planned');
    expect(appSupportFace(at('planned', '2026-01-01'))).toBe('out');
  });
});
