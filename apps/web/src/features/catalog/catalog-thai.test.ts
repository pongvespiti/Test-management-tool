import { describe, expect, it } from '@jest/globals';
import {
  catalogMarketCodeSchema,
  correctCatalogSetSchema,
  recordCatalogSetSchema,
  createAppVersionSchema,
  createCatalogClassSchema,
  createCatalogFunctionSchema,
  createCatalogModelSchema,
  createCatalogSizeSchema,
  updateAppVersionSchema,
} from '@tmt/shared';
import { schemaErrors } from '@/lib/form-errors';
import { formMessageText } from '@/lib/forms';
import { translate } from '@/lib/i18n';
import { COMPARE_QUICK_VIEWS } from './compare/compare-page-filter-bar';
import { COMPARE_WORD_TEXTS } from './compare/compare-word';
import { ASSIGN_VIEW_LABELS } from './import/assign-card';
import { CHANGE_VIEW_LABELS } from './import/change-model';
import { FIELD_TEXTS } from './import/field-texts';
import { SERVER_PLACE_LABELS } from './server/server-feature-filter';
import { HEADER_ACTIONS } from './import/headers-card';
import { NOTICE_TITLES } from './import/import-notice';
import { MISSING_ACTIONS } from './import/missing-card';
import { AGAIN_TEXTS } from './change-points/review-texts';
import {
  NOTHING_TO_CORRECT,
  SAME_SET,
  START_MISSING,
  START_MISSING_OR_UNKNOWN,
} from './set-form-model';
import { PLACE_NAMES } from './set-text';
import { CONTROL_PATH_TEXTS, SPEC_VALUE_TEXTS, VALUE_SORT_TEXTS } from './spec-texts';
import { ACTION_TEXTS } from './use-catalog-actions';

const THAI = /[ก-๙]/;
const th = (text: string, values?: Parameters<typeof translate>[2]) =>
  translate('th', text, values);

/** Texts that reach `t()` through a variable, which the scan of `th-coverage.test.ts` misses. */
describe('Thai of the catalog messages', () => {
  it('has Thai for the names of the IDs and the texts of the set dialogs', () => {
    for (const text of [
      ...Object.values(PLACE_NAMES),
      '{places} is different from the record.',
      '{places} are different from the record.',
      NOTHING_TO_CORRECT,
      SAME_SET,
      START_MISSING,
      START_MISSING_OR_UNKNOWN,
      'Start date',
      'Start date of this period',
      'Reason',
      'Label',
      'Change|class',
      'Choose|class',
    ])
      expect([text, th(text)]).toEqual([text, expect.stringMatching(THAI)]);
  });

  it('has Thai for the spec values, the control paths and the function messages', () => {
    for (const text of [
      ...Object.values(SPEC_VALUE_TEXTS).flatMap(({ label, short }) => [label, short]),
      ...Object.values(CONTROL_PATH_TEXTS).flatMap((texts) => Object.values(texts)),
      ...Object.values(VALUE_SORT_TEXTS),
      'English name',
      'Thai name',
      'New group name',
      'Group',
      'Could not save the spec',
      'Could not save the function',
      'Could not add the function',
      'Could not merge',
      'Move {name} up',
      'Move {name} down',
    ])
      expect([text, th(text)]).toEqual([text, expect.stringMatching(THAI)]);
  });

  it('has Thai for the quick views and the words of Compare', () => {
    for (const text of [
      ...Object.values(COMPARE_QUICK_VIEWS).map((v) => v.label),
      ...COMPARE_WORD_TEXTS,
    ])
      expect([text, th(text)]).toEqual([text, expect.stringMatching(THAI)]);
  });

  it('has Thai for the texts of the import', () => {
    for (const text of [
      ...Object.values(ASSIGN_VIEW_LABELS),
      ...Object.values(CHANGE_VIEW_LABELS),
      ...Object.values(FIELD_TEXTS).filter((label) => label !== 'Gen'),
      ...Object.values(NOTICE_TITLES),
      ...[...HEADER_ACTIONS, ...MISSING_ACTIONS].map((a) => a.label),
      'blank|mark',
      '{models} of TMT is not in this file.',
      '{models} of TMT are not in this file.',
      'The file was checked again. {choices} no longer fits and is open again. The others are kept.',
      'The file was checked again. {choices} no longer fit and are open again. The others are kept.',
      '{code} {place}: not recorded. The file has {id}.',
      '{code} {place}: {old} came from an Excel file on {date}. The file has {id}.',
      '{code} {place}: {name} typed {old} on {date}. The file has {id}.',
      'Keep {ids}',
      '{ids} is a new set',
      '{ids} corrects a wrong ID',
      'Class that is not in the list',
      'New class (size)',
      'The import adds it to the list when you confirm.',
      'Which models',
      'Kind of change',
      'Could not read the file',
      'Could not check the file',
      'Could not confirm the import',
      'Past import',
      'Use as reference class',
      'Other changes',
      'Changes',
    ])
      expect([text, th(text)]).toEqual([text, expect.stringMatching(THAI)]);
  });

  it('has Thai for the menu and the lists of the change points', () => {
    for (const text of [
      ...Object.values(AGAIN_TEXTS),
      'Back to Develop…',
      'Needs a reason. Change points are withdrawn.',
      'Show change points: {code}',
      'Hide change points: {code}',
      '1 other point did not change',
      '{n} other points did not change',
    ])
      expect([text, th(text)]).toEqual([text, expect.stringMatching(THAI)]);
  });

  it('has Thai for the words of server features that depend on what differs', () => {
    for (const start of ['From', 'from', 'in'])
      for (const differ of ['classes', 'markets']) {
        const text = `${start} {first}, some {second}|${differ}`;
        expect([text, th(text)]).toEqual([text, expect.stringMatching(THAI)]);
      }
    for (const text of [
      'some from {version}|classes',
      'some from {version}|markets',
      ...Object.values(SERVER_PLACE_LABELS),
    ])
      expect([text, th(text)]).toEqual([text, expect.stringMatching(THAI)]);
  });

  it('has Thai for how an action went', () => {
    for (const text of ACTION_TEXTS)
      expect([text, th(text)]).toEqual([text, expect.stringMatching(THAI)]);
  });

  it('has Thai for every message of the forms', () => {
    const messages = [
      ...Object.values(schemaErrors(createCatalogModelSchema, {})),
      ...Object.values(
        schemaErrors(createCatalogModelSchema, {
          code: 'ACU25X',
          markets: ['TH', 'TH'],
          marketStatus: 'new',
          gen: 'g'.repeat(500),
          remark: 'r'.repeat(5000),
          sizeIds: [1, 1],
          remoteCode: 'c'.repeat(500),
          manualUrl: 'ftp://x',
        }),
      ),
      ...Object.values(
        schemaErrors(createCatalogModelSchema, {
          code: 'ACU**X',
          markets: [],
          marketStatus: 'new',
          gen: ' ',
        }),
      ),
      ...Object.values(schemaErrors(catalogMarketCodeSchema, '!')),
      ...[undefined, Number('abc'), 0, 1.5, 1e6].flatMap((size) =>
        Object.values(schemaErrors(createCatalogSizeSchema, { size })),
      ),
      ...Object.values(schemaErrors(createCatalogClassSchema, {})),
      ...[
        {},
        { groupName: ' ', name: ' ', nameTh: null },
        { groupName: 'g'.repeat(500), name: 'n'.repeat(500), nameTh: 't'.repeat(500) },
      ].flatMap((body) => Object.values(schemaErrors(createCatalogFunctionSchema, body))),
      ...[
        {},
        { swIndoor: '', swOutdoor: '', eepromIndoor: '', eepromOutdoor: '', label: 'final' },
        {
          swIndoor: 'SW#1',
          swOutdoor: 'n/a',
          eepromIndoor: 'E'.repeat(500),
          validFrom: '1900-01-01',
        },
        { validFrom: '2999-01-01', label: 'other' },
        { classIds: [], reason: '' },
        { classIds: [1, 1], reason: 'r'.repeat(5000) },
      ].flatMap((body) => [
        ...Object.values(schemaErrors(recordCatalogSetSchema, body)),
        ...Object.values(schemaErrors(correctCatalogSetSchema, body)),
      ]),
      ...[
        {},
        { name: '1.1.7(2.0.0)', targetOn: '1900-01-01', releasedOn: '2999-01-01' },
        { name: 'next', targetOn: '2026-12-01', note: 'n'.repeat(5000), reason: 'r'.repeat(5000) },
        { name: '1.'.repeat(200) + '1', targetOn: '2026-12-01' },
      ].flatMap((body) => [
        ...Object.values(schemaErrors(createAppVersionSchema, body)),
        ...Object.values(schemaErrors(updateAppVersionSchema, body)),
      ]),
    ];
    expect(messages.length).toBeGreaterThan(10);
    const english = messages.filter((m) => !THAI.test(formMessageText(m, th)));
    expect(english).toEqual([]);
  });
});
