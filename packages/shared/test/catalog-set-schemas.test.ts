import { describe, expect, it } from '@jest/globals';
import {
  CATALOG_LIMITS,
  MAX_CATALOG_CORRECTION_CLASSES,
  catalogIdSchema,
  correctCatalogSetSchema,
  latestCalendarDate,
  recordCatalogSetSchema,
  shiftCalendarDate,
} from '../src';

const ids = { swIndoor: ' sw-4120 ', swOutdoor: '', eepromIndoor: 'ee-2214', eepromOutdoor: '' };
const noIds = { swIndoor: ' ', swOutdoor: '', eepromIndoor: '', eepromOutdoor: '' };
const first = { ...ids, label: 'develop', validFrom: null, currentPeriodId: null };
const correction = { ...ids, classIds: [3], reason: ' Two digits swapped ' };

describe('recordCatalogSetSchema', () => {
  it('stores the normal form of the IDs; the start may be unknown', () => {
    expect(recordCatalogSetSchema.parse(first)).toEqual({
      swIndoor: 'SW-4120',
      swOutdoor: '',
      eepromIndoor: 'EE-2214',
      eepromOutdoor: '',
      label: 'develop',
      validFrom: null,
      currentPeriodId: null,
    });
  });

  it('measures an ID without the white space around it', () => {
    const longest = 'A'.repeat(CATALOG_LIMITS.maxUnitId);
    const parse = (swIndoor: string) =>
      recordCatalogSetSchema.safeParse({ ...first, swIndoor }).success;
    expect(parse(`  ${longest}  `)).toBe(true);
    expect(parse(`${longest}A`)).toBe(false);
  });

  it('takes the latest date on earth and nothing after it', () => {
    const latest = latestCalendarDate(new Date());
    const parse = (validFrom: string) =>
      recordCatalogSetSchema.safeParse({ ...first, validFrom }).success;
    expect(parse(latest)).toBe(true);
    expect(parse(shiftCalendarDate(latest, 2))).toBe(false);
  });

  it.each([
    ['no ID at all', noIds],
    ['a missing ID field', { swOutdoor: undefined }],
    ['a sign that is not allowed', { swIndoor: 'SW#1' }],
    ['no label', { label: undefined }],
    ['an unknown label', { label: 'beta' }],
    ['a start that is not sent', { validFrom: undefined }],
    ['a time in the start', { validFrom: '2026-12-01T00:00:00Z' }],
    ['a day that does not exist', { validFrom: '2026-02-30' }],
    ['a year with a typing mistake', { validFrom: '0206-12-01' }],
    ['no word about the current period', { currentPeriodId: undefined }],
  ])('refuses %s', (_name, change) => {
    expect(recordCatalogSetSchema.safeParse({ ...first, ...change }).success).toBe(false);
  });
});

const classIds = (count: number) => Array.from({ length: count }, (_, i) => i + 1);

describe('correctCatalogSetSchema', () => {
  it('needs a reason and a class; label and start are optional', () => {
    expect(correctCatalogSetSchema.parse(correction)).toMatchObject({
      classIds: [3],
      reason: 'Two digits swapped',
    });
    const period = { id: 5, validFrom: null };
    expect(correctCatalogSetSchema.parse({ ...correction, label: 'final', period })).toMatchObject({
      label: 'final',
      period,
    });
  });

  it('takes as many classes as the limit', () => {
    const most = { ...correction, classIds: classIds(MAX_CATALOG_CORRECTION_CLASSES) };
    expect(correctCatalogSetSchema.safeParse(most).success).toBe(true);
  });

  it.each([
    ['no ID at all', noIds],
    ['no class', { classIds: [] }],
    ['a class twice', { classIds: [3, 3] }],
    ['too many classes', { classIds: classIds(MAX_CATALOG_CORRECTION_CLASSES + 1) }],
    ['an empty reason', { reason: '  ' }],
    ['a reason that is too long', { reason: 'r'.repeat(CATALOG_LIMITS.maxReason + 1) }],
    ['a period without a start', { period: { id: 5 } }],
  ])('refuses %s', (_name, change) => {
    expect(correctCatalogSetSchema.safeParse({ ...correction, ...change }).success).toBe(false);
  });
});

it.each([
  ['-', 'Leave it empty when the ID is not known'],
  ['SW#1', 'Use letters, digits, spaces and - _ . /'],
])('says what is wrong with the ID %j', (id, message) => {
  expect(catalogIdSchema.safeParse(id).error?.issues.map((i) => i.message)).toEqual([message]);
});
