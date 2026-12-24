import { describe, expect, it } from '@jest/globals';
import {
  CATALOG_LIMITS,
  catalogHistoryQuerySchema,
  createAppVersionSchema,
  latestCalendarDate,
  releaseSchema,
  setAppSupportSchema,
  shiftCalendarDate,
  updateAppVersionSchema,
  updateReleaseSchema,
} from '../src';

const updatedAt = '2026-12-24T10:00:00.000Z';
const messages = (result: { error?: { issues: { message: string }[] } }) =>
  result.error?.issues.map((i) => i.message) ?? [];

describe('createAppVersionSchema', () => {
  it('stores the name without its v and empty values as null', () => {
    expect(
      createAppVersionSchema.parse({
        name: ' v1.1.8 ',
        targetOn: '2027-01-20',
        releasedOn: '',
        note: '  ',
      }),
    ).toEqual({ name: '1.1.8', targetOn: '2027-01-20', releasedOn: null, note: null });
    expect(createAppVersionSchema.parse({ name: '1.2', targetOn: '2020-01-01' })).toEqual({
      name: '1.2',
      targetOn: '2020-01-01',
      releasedOn: null,
    });
  });

  it('says what is wrong with a name', () => {
    const parse = (name: string) =>
      messages(createAppVersionSchema.safeParse({ name, targetOn: '2027-01-20' }));
    expect(parse('FW 2.4.0')).toEqual(['Use numbers with dots, for example 1.1.8']);
    expect(parse('1.1.7(2.0.0)')).toEqual([
      'This is the name of a build. Type the app version, 1.1.7',
    ]);
    // Longer than a version name may be, and still answered as the build it is.
    expect(parse('1.1.10(2026.12.24.001)')).toEqual([
      'This is the name of a build. Type the app version, 1.1.10',
    ]);
  });

  it('needs a planned release date from the earliest date on', () => {
    expect(createAppVersionSchema.safeParse({ name: '1.1' }).success).toBe(false);
    expect(createAppVersionSchema.safeParse({ name: '1.1', targetOn: '' }).success).toBe(false);
    expect(
      messages(createAppVersionSchema.safeParse({ name: '1.1', targetOn: '1989-12-31' })),
    ).toEqual(['The date is too long ago']);
  });

  it('refuses a release date that is in the future everywhere', () => {
    const today = latestCalendarDate(new Date());
    const parse = (releasedOn: string) =>
      createAppVersionSchema.safeParse({ name: '1.1', targetOn: '2027-01-20', releasedOn });
    expect(parse(today).success).toBe(true);
    expect(messages(parse(shiftCalendarDate(today, 1)))).toEqual([
      'The date cannot be in the future',
    ]);
    expect(messages(parse('1989-12-31'))).toEqual(['The date is too long ago']);
  });

  it('limits the note', () => {
    const parse = (note: string) =>
      createAppVersionSchema.safeParse({ name: '1.1', targetOn: '2027-01-20', note });
    expect(parse('x'.repeat(CATALOG_LIMITS.maxRemark)).success).toBe(true);
    expect(parse('x'.repeat(CATALOG_LIMITS.maxRemark + 1)).success).toBe(false);
  });
});

describe('updateAppVersionSchema', () => {
  it('leaves out what was not sent', () => {
    expect(updateAppVersionSchema.parse({ targetOn: '2027-01-20', updatedAt })).toStrictEqual({
      targetOn: '2027-01-20',
      updatedAt,
    });
  });

  it('clears the release date and the note', () => {
    expect(
      updateAppVersionSchema.parse({ releasedOn: null, note: '', reason: ' ', updatedAt }),
    ).toEqual({ releasedOn: null, note: null, updatedAt });
  });

  it('needs a change and updatedAt', () => {
    expect(updateAppVersionSchema.safeParse({ updatedAt }).success).toBe(false);
    expect(updateAppVersionSchema.safeParse({ reason: 'why', updatedAt }).success).toBe(false);
    expect(updateAppVersionSchema.safeParse({ name: '1.1' }).success).toBe(false);
  });

  it('keeps a typed reason', () => {
    expect(updateAppVersionSchema.parse({ name: 'v1.1', reason: ' why ', updatedAt }).reason).toBe(
      'why',
    );
  });
});

describe('setAppSupportSchema', () => {
  const models = [
    { modelId: 1, updatedAt },
    { modelId: 2, updatedAt: null },
  ];

  it('needs a version for Supported and Planned', () => {
    for (const status of ['supported', 'planned']) {
      expect(setAppSupportSchema.parse({ models, status, versionId: 3 })).toEqual({
        models,
        status,
        versionId: 3,
      });
      expect(messages(setAppSupportSchema.safeParse({ models, status }))).toEqual([
        'Choose a version',
      ]);
      expect(setAppSupportSchema.safeParse({ models, status, versionId: null }).success).toBe(
        false,
      );
    }
  });

  it('refuses a version for Not planned and Not set', () => {
    for (const status of ['not_planned', 'not_set']) {
      expect(setAppSupportSchema.parse({ models, status }).versionId).toBeNull();
      expect(messages(setAppSupportSchema.safeParse({ models, status, versionId: 3 }))).toEqual([
        'A version goes only with Supported or Planned',
      ]);
    }
  });

  it('takes 1 to maxAppSupportModels models, each once, each with what was seen', () => {
    const many = (n: number) =>
      Array.from({ length: n }, (_, i) => ({ modelId: i + 1, updatedAt: null }));
    const ok = (list: unknown) =>
      setAppSupportSchema.safeParse({ models: list, status: 'not_set' }).success;
    expect(ok([])).toBe(false);
    expect(ok(many(CATALOG_LIMITS.maxAppSupportModels))).toBe(true);
    expect(ok(many(CATALOG_LIMITS.maxAppSupportModels + 1))).toBe(false);
    expect(ok([{ modelId: 1 }])).toBe(false);
    expect(
      messages(
        setAppSupportSchema.safeParse({
          models: [models[0], models[0]],
          status: 'not_set',
        }),
      ),
    ).toEqual(['A model is chosen twice']);
  });

  it('limits the reason and takes an empty one as none', () => {
    const parse = (reason: string) =>
      setAppSupportSchema.safeParse({ models, status: 'not_set', reason });
    expect(parse('  ').data?.reason).toBeUndefined();
    expect(parse('x'.repeat(CATALOG_LIMITS.maxReason + 1)).success).toBe(false);
  });
});

describe('the app version of a release', () => {
  it('is taken, cleared with null and left alone when missing', () => {
    expect(releaseSchema.parse({ name: 'v1.1', appVersionId: 3 }).appVersionId).toBe(3);
    expect(updateReleaseSchema.parse({ appVersionId: null }).appVersionId).toBeNull();
    expect(updateReleaseSchema.parse({ description: 'x' })).toStrictEqual({ description: 'x' });
    expect(updateReleaseSchema.safeParse({ appVersionId: 0 }).success).toBe(false);
  });
});

describe('catalogHistoryQuerySchema', () => {
  it('takes the history of versions and of app support', () => {
    expect(catalogHistoryQuerySchema.parse({ entityType: 'app_version' }).entityType).toBe(
      'app_version',
    );
    expect(catalogHistoryQuerySchema.parse({ entityType: 'app_support' }).entityType).toBe(
      'app_support',
    );
  });
});
