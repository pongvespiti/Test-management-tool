import { describe, expect, it } from '@jest/globals';
import {
  appVersionEditNeedsReason,
  appVersionForReleaseName,
  appVersionInUseDetails,
  appVersionSortKey,
  calendarDaysBetween,
  compareAppVersions,
  parseAppVersionName,
  releaseAppVersionChoices,
  releaseAppVersionError,
  releaseDateBlockers,
} from '../src';

describe('parseAppVersionName', () => {
  it.each([
    [' v1.1.8 ', '1.1.8', '0001.0001.0008.0000'],
    ['V2', '2', '0002.0000.0000.0000'],
    ['1.1', '1.1', '0001.0001.0000.0000'],
    ['1.1.0', '1.1.0', '0001.0001.0000.0000'],
    ['1.1.08', '1.1.08', '0001.0001.0008.0000'],
    ['1111.2222.3333.4444', '1111.2222.3333.4444', '1111.2222.3333.4444'],
  ])('reads %j', (text, name, sortKey) => {
    expect(parseAppVersionName(text)).toEqual({ ok: true, name, sortKey });
  });

  it.each(['1.1.7(2.0.0)', 'v1.1.7(2.0.0)', '1.1.7 (2)'])('refuses the build name %j', (text) => {
    expect(parseAppVersionName(text)).toEqual({ ok: false, problem: 'build', version: '1.1.7' });
  });

  it.each([
    '',
    '  ',
    'v',
    'vv1',
    'v 1',
    '1.',
    '.1',
    '1..2',
    '1.2.3.4.5',
    '12345',
    '1.12345',
    'FW 2.4.0',
    '1.2.0-beta',
    'next',
    'release(1.1)',
    '1,1',
  ])('refuses %j', (text) => {
    expect(parseAppVersionName(text)).toEqual({ ok: false, problem: 'format' });
  });
});

describe('the order of versions', () => {
  it('pads every key to four parts of four digits', () => {
    expect(appVersionSortKey('1.1.8')).toBe('0001.0001.0008.0000');
    expect(() => appVersionSortKey('next')).toThrow();
  });

  it('puts 1.1.10 after 1.1.9 and takes 1.1 and 1.1.0 as one', () => {
    const names = ['1.1.10', '2', '1.1.9', '1.1.0.1', '1.1', '0.9'];
    expect(names.map((name) => ({ name })).toSorted(compareAppVersions)).toEqual(
      ['0.9', '1.1', '1.1.0.1', '1.1.9', '1.1.10', '2'].map((name) => ({ name })),
    );
    expect(compareAppVersions({ name: '1.1' }, { name: '1.1.0' })).toBe(0);
  });
});

const versions = [
  { id: 3, name: '1.1', retired: false },
  { id: 1, name: '0.9', retired: true },
  { id: 2, name: '1.0', retired: false },
  { id: 4, name: '1.2', retired: true },
];

describe('the app version of a release', () => {
  it('offers the version that the whole release name writes', () => {
    const offered = versions.filter((v) => !v.retired);
    expect(appVersionForReleaseName('v1.1', offered)?.id).toBe(3);
    expect(appVersionForReleaseName(' 1.1.0 ', offered)?.id).toBe(3);
    expect(appVersionForReleaseName('Release 1.1', offered)).toBeNull();
    expect(appVersionForReleaseName('1.1.7(2.0.0)', offered)).toBeNull();
    expect(appVersionForReleaseName('v1.3', offered)).toBeNull();
  });

  it('lists the versions not retired and the linked one, in version order', () => {
    expect(releaseAppVersionChoices(versions, null).map((v) => v.id)).toEqual([2, 3]);
    expect(releaseAppVersionChoices(versions, 1).map((v) => v.id)).toEqual([1, 2, 3]);
  });

  it('takes any version that is not retired, and keeps a retired one that is linked', () => {
    const open = { retired: false };
    const retired = { retired: true };
    expect(releaseAppVersionError(undefined, 1, null)).toBeNull();
    expect(releaseAppVersionError(null, 1, null)).toBeNull();
    expect(releaseAppVersionError(2, null, null)).toBe('BAD_APP_VERSION');
    expect(releaseAppVersionError(2, null, open)).toBeNull();
    expect(releaseAppVersionError(2, null, retired)).toBe('CATALOG_VERSION_RETIRED');
    expect(releaseAppVersionError(2, 1, retired)).toBe('CATALOG_VERSION_RETIRED');
    expect(releaseAppVersionError(2, 2, retired)).toBeNull();
  });
});

const model = { id: 7, code: 'ACU**X', retired: false };
const gone = { id: 8, code: 'ACK**A', retired: true };

describe('clearing the release date', () => {
  it('is blocked by the models supported since the version, retired ones too', () => {
    expect(releaseDateBlockers('2026-01-01', null, [model, gone])).toEqual([model, gone]);
  });

  it('is free without them, and changing the date is allowed', () => {
    expect(releaseDateBlockers('2026-01-01', null, [])).toEqual([]);
    expect(releaseDateBlockers('2026-01-01', '2026-02-01', [model])).toEqual([]);
    expect(releaseDateBlockers('2026-01-01', undefined, [model])).toEqual([]);
    expect(releaseDateBlockers(null, null, [model])).toEqual([]);
  });
});

describe('the reason of an edit', () => {
  it('is needed only when the planned release moves', () => {
    expect(appVersionEditNeedsReason('2027-01-20', '2027-02-03')).toBe(true);
    expect(appVersionEditNeedsReason('2027-01-20', '2027-01-06')).toBe(true);
    expect(appVersionEditNeedsReason('2027-01-20', '2027-01-20')).toBe(false);
    expect(appVersionEditNeedsReason('2027-01-20', undefined)).toBe(false);
  });
});

describe('deleting a version', () => {
  it('is possible only when nothing uses it', () => {
    expect(appVersionInUseDetails([], 0)).toBeNull();
    expect(appVersionInUseDetails([gone], 0)).toEqual({
      count: 1,
      models: [gone],
      serverModels: [],
      releases: 0,
    });
    expect(appVersionInUseDetails([], 2)).toEqual({
      count: 2,
      models: [],
      serverModels: [],
      releases: 2,
    });
    expect(appVersionInUseDetails([model, gone], 1)?.count).toBe(3);
    // A model that is in both lists counts once.
    expect(appVersionInUseDetails([model], 1, [model, gone])).toEqual({
      count: 3,
      models: [model],
      serverModels: [model, gone],
      releases: 1,
    });
    expect(appVersionInUseDetails([], 0, [gone])?.count).toBe(1);
  });
});

describe('calendarDaysBetween', () => {
  it('counts whole days, negative when the second date is earlier', () => {
    expect(calendarDaysBetween('2027-01-20', '2027-03-31')).toBe(70);
    expect(calendarDaysBetween('2027-03-31', '2027-01-20')).toBe(-70);
    expect(calendarDaysBetween('2027-03-31', '2027-03-31')).toBe(0);
  });
});
