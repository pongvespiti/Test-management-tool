import { describe, expect, it } from '@jest/globals';
import { translate } from '@/lib/i18n';
import { makeVersion } from '../test-fixtures';
import {
  applyMyVersion,
  lacksReason,
  newDateText,
  versionBody,
  versionChangedByOthers,
  versionChanges,
  versionErrors,
  versionValues,
} from './app-version-form-model';

const t = (text: string, values?: Parameters<typeof translate>[2]) => translate('en', text, values);
const BASE = makeVersion(8, '1.1.8', { note: 'First models.', plannedModels: 4 });
const values = (overrides = {}) => ({ ...versionValues(BASE), ...overrides });

describe('values of the version editor', () => {
  it('compares what would be stored, not what was typed', () => {
    expect(versionChanges(BASE, values())).toEqual({});
    expect(versionChanges(BASE, values({ name: ' v1.1.8 ', note: ' First models. ' }))).toEqual({});
    expect(
      versionChanges(BASE, values({ name: 'v1.1.9', note: ' ', releasedOn: '2026-12-20' })),
    ).toEqual({ name: '1.1.9', note: null, releasedOn: '2026-12-20' });
  });

  it('sends only what changed, with the reason and the updatedAt of the start', () => {
    expect(versionBody(BASE, values({ targetOn: '2027-02-03', reason: ' Late. ' }))).toEqual({
      targetOn: '2027-02-03',
      reason: 'Late.',
      updatedAt: BASE.updatedAt,
    });
  });

  it('needs a reason for another planned date only, blanks are none', () => {
    expect(lacksReason(BASE, values({ note: 'x', releasedOn: '2026-12-20' }))).toBe(false);
    expect(lacksReason(BASE, values({ targetOn: '2027-02-03', reason: '  ' }))).toBe(true);
    expect(lacksReason(BASE, values({ targetOn: '2027-02-03', reason: 'Late' }))).toBe(false);
  });

  it('refuses the name of a build and tells the version', () => {
    expect(versionErrors(BASE, values({ name: '1.1.7(2.0.0)' })).name).toBe(
      'This is the name of a build. Type the app version, 1.1.7',
    );
    expect(versionErrors(BASE, values({ name: 'next' })).name).toBe(
      'Use numbers with dots, for example 1.1.8',
    );
  });

  it('puts only my changes on top of what somebody else saved', () => {
    const fresh = { ...BASE, name: '1.1.80', targetOn: '2027-03-01', updatedAt: 'later' };
    expect(applyMyVersion(BASE, fresh, values({ note: 'Mine', reason: 'Why' }))).toEqual({
      name: '1.1.80',
      targetOn: '2027-03-01',
      releasedOn: null,
      note: 'Mine',
      reason: 'Why',
    });
    expect(versionChangedByOthers(BASE, { ...fresh, retired: true }, t)).toEqual([
      { label: 'Version', value: '1.1.80' },
      { label: 'Planned release', value: 'Mar 1, 2027' },
      { label: 'Status', value: 'Retired' },
    ]);
  });

  it.each([
    [
      {},
      '2027-02-03',
      '14 days later than Jan 20, 2027. The new date moves all 4 models planned for 1.1.8.',
    ],
    [
      { plannedModels: 1 },
      '2027-01-19',
      '1 day earlier than Jan 20, 2027. The new date moves the model planned for 1.1.8.',
    ],
    [{ plannedModels: 0 }, '2027-02-03', '14 days later than Jan 20, 2027.'],
    [{ releasedOn: '2026-12-01' }, '2027-02-03', '14 days later than Jan 20, 2027.'],
    [{}, '2027-01-20', null],
    [{}, null, null],
  ])('says what a new planned date does (%j, %s)', (version, targetOn, text) => {
    expect(newDateText({ ...BASE, ...version }, targetOn, t)).toBe(text);
  });
});
