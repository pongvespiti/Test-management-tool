import { describe, expect, it } from '@jest/globals';
import {
  CATALOG_LIMITS,
  catalogImportConfirmSchema,
  catalogImportDecisionsSchema,
  catalogImportFingerprint,
  catalogImportPreviewSchema,
  countCatalogImportChoices,
  createCatalogModelSchema,
  isCatalogManualUrl,
  updateCatalogClassSchema,
} from '../src';

const NONE = { headers: [], missing: [], ids: [], clearCells: [], useFileFields: [] };

const REVISION = { lastChangeId: 7, changeCount: 5, lastImportId: null };

describe('import requests', () => {
  it('the preview works with the file alone and takes the decisions as JSON text', () => {
    expect(catalogImportPreviewSchema.parse({})).toEqual({ decisions: NONE });
    const decisions = { headers: [{ headerKey: 'a\tb', action: 'ignore' as const }] };
    expect(catalogImportPreviewSchema.parse({ decisions: JSON.stringify(decisions) })).toEqual({
      decisions: { ...NONE, ...decisions },
    });
    expect(catalogImportPreviewSchema.safeParse({ decisions: '{' }).success).toBe(false);
  });

  it('confirm needs the fingerprint and the decisions', () => {
    const fingerprint = catalogImportFingerprint('ab12', REVISION);
    expect(catalogImportConfirmSchema.safeParse({ fingerprint, decisions: '{}' }).success).toBe(
      true,
    );
    expect(catalogImportConfirmSchema.safeParse({ decisions: '{}' }).success).toBe(false);
    expect(catalogImportConfirmSchema.safeParse({ fingerprint }).success).toBe(false);
  });

  it('the fingerprint moves with the file, every change and every import', () => {
    const all = [
      catalogImportFingerprint('ab12', REVISION),
      catalogImportFingerprint('ab13', REVISION),
      catalogImportFingerprint('ab12', { ...REVISION, lastChangeId: 8 }),
      catalogImportFingerprint('ab12', { ...REVISION, lastChangeId: null }),
      catalogImportFingerprint('ab12', { ...REVISION, changeCount: 6 }),
      catalogImportFingerprint('ab12', { ...REVISION, lastImportId: 1 }),
    ];
    expect(new Set(all).size).toBe(all.length);
  });
});

describe('decisions', () => {
  const ok = (v: object) => catalogImportDecisionsSchema.safeParse(v).success;
  const ids = (v: object) => ok({ ids: [{ code: 'acu**x', ...v }] });

  it('a correction needs a reason and a new set a date that is not in the future', () => {
    expect(ids({ action: 'correct', reason: ' ' })).toBe(false);
    expect(ids({ action: 'correct', reason: 'Typing mistake' })).toBe(true);
    // What PostgreSQL refuses; a whole emoji is fine.
    expect(ids({ action: 'correct', reason: 'Typing\u0000 mistake' })).toBe(false);
    expect(ids({ action: 'correct', reason: 'Typing \ud83d mistake' })).toBe(false);
    expect(ids({ action: 'correct', reason: 'Typing \ud83d\ude00 mistake' })).toBe(true);
    expect(ids({ action: 'new_set' })).toBe(false);
    expect(ids({ action: 'new_set', validFrom: '2999-01-01' })).toBe(false);
    expect(ids({ action: 'new_set', validFrom: '2026-12-01' })).toBe(true);
  });

  it('refuses a size outside the range and two answers about one thing', () => {
    expect(ids({ action: 'fill', size: CATALOG_LIMITS.maxSize + 1 })).toBe(false);
    const out = (code: string) => ({ code, action: 'leave_out' });
    expect(ok({ ids: [out('ACU**X'), out('ac-u**x')] })).toBe(false);
  });

  it('counts answers', () => {
    const decisions = catalogImportDecisionsSchema.parse({
      ids: [{ code: 'ACU**X', action: 'leave_out' }],
      clearCells: [{ code: 'ACU**X', functionId: 3, controlPath: 'app' }],
    });
    expect(countCatalogImportChoices(decisions)).toBe(2);
  });
});

describe('new fields of models and classes', () => {
  it('a manual link is http or https', () => {
    expect(isCatalogManualUrl('https://example.com/manual.pdf')).toBe(true);
    expect(isCatalogManualUrl(' HTTP://example.com ')).toBe(true);
    for (const bad of [
      'javascript:alert(1)',
      'example.com',
      'https://',
      'https://a b',
      'file:///x',
    ])
      expect(isCatalogManualUrl(bad)).toBe(false);
  });

  it('are checked and may be left out', () => {
    const base = { code: 'ACU**X', markets: ['TH'], marketStatus: 'new', gen: 'Gen 4' };
    expect(
      createCatalogModelSchema.parse({ ...base, manualUrl: '', remoteCode: ' ' }),
    ).toMatchObject({ manualUrl: null, remoteCode: null });
    expect(createCatalogModelSchema.safeParse(base).success).toBe(true);
    expect(createCatalogModelSchema.safeParse({ ...base, manualUrl: 'javascript:x' }).success).toBe(
      false,
    );
    const updatedAt = '2026-12-22T08:00:00.000Z';
    expect(updateCatalogClassSchema.parse({ isReference: true, updatedAt })).toMatchObject({
      isReference: true,
    });
  });
});
