import { describe, expect, it } from '@jest/globals';
import type { CatalogStaleServerValueDTO } from '@tmt/shared';
import { LEAD, makeModel, makeServerValue, makeVersion } from '../test-fixtures';
import {
  EMPTY_SERVER_DRAFT as EMPTY,
  keepMine,
  parseServerDraft,
  serializeServerDraft,
  serverDraftState,
  setAllClasses,
  setServerChoice,
  takeTheirs,
  toSaveInput,
  withoutSettled,
  type ServerChoice,
  type ServerDraft,
} from './server-draft-model';

const V7 = makeVersion(7, '1.1.7');
const V8 = makeVersion(8, '1.1.8');
const VERSIONS = [V7, V8];
/** Classes 25 (250) and 60 (600), markets TH and TW. */
const model = makeModel();
const [C25, C60] = model.classes as [(typeof model.classes)[0], (typeof model.classes)[0]];
const T1 = '2026-12-05T00:00:00.000Z';
const T2 = '2026-12-06T00:00:00.000Z';
const OFF: ServerChoice = { state: 'off' };
const from8: ServerChoice = { state: 'on', from: { id: 8, name: '1.1.8' } };
const values = [makeServerValue(250, V7, { updatedAt: T1 })];
const all25 = { cls: C25, market: '' };
const tw25 = { cls: C25, market: 'TW' };

const stateOf = (draft: ServerDraft, m = model, v = values, versions = VERSIONS) =>
  serverDraftState(draft, m, v, versions);
const kinds = (draft: ServerDraft, ...rest: [typeof model?, typeof values?, typeof VERSIONS?]) =>
  Object.entries(stateOf(draft, ...rest))
    .filter(([, list]) => list.length > 0)
    .map(([kind, list]) => `${kind} ${list.length}`);

describe('draft of server values', () => {
  it('keeps a change with what the person saw, and forgets one that is stored already', () => {
    const draft = setServerChoice(EMPTY, values, all25, OFF);
    expect(draft.entries).toEqual([
      { classId: 250, classCode: 'ACU25X', market: '', seen: T1, choice: OFF },
    ]);
    const back = setServerChoice(draft, values, all25, {
      state: 'on',
      from: { id: 7, name: '1.1.7' },
    });
    expect(back.entries).toEqual([]);
    expect(setServerChoice(EMPTY, values, tw25, { state: 'clear' }).entries).toEqual([]);
  });

  it('drops what somebody else saved the same way meanwhile, and keeps the rest', () => {
    let draft = setServerChoice(EMPTY, values, all25, from8);
    draft = { ...setServerChoice(draft, values, tw25, OFF), reason: 'Why' };
    const newer = [makeServerValue(250, V8, { updatedAt: T2 })];
    const left = withoutSettled(draft, newer);
    expect(left.entries.map((e) => e.market)).toEqual(['TW']);
    expect(left.reason).toBe('Why');
    expect(withoutSettled(left, newer)).toBe(left);
  });

  it('does not take over the newer updatedAt when the value is read again', () => {
    const newer = [makeServerValue(250, V8, { updatedAt: T2 })];
    const draft = setServerChoice(EMPTY, values, all25, OFF);
    const again = setServerChoice(draft, newer, all25, { state: 'clear' });
    expect(again.entries[0]!.seen).toBe(T1);
  });

  it('cannot save On without a version, nor a market without a choice', () => {
    let draft = setServerChoice(EMPTY, values, { cls: C60, market: '' }, { state: 'on' });
    draft = setServerChoice(draft, values, tw25, { state: 'open' });
    expect(kinds(draft)).toEqual(['unfinished 2']);
    draft = setServerChoice(draft, values, { cls: C60, market: '' }, { state: 'on', from: null });
    draft = setServerChoice(draft, values, tw25, OFF);
    expect(kinds(draft)).toEqual(['ready 2']);
    expect(toSaveInput(stateOf(draft).ready, 1, ' Ready. ')).toEqual({
      changes: [
        {
          classId: 600,
          featureId: 1,
          market: '',
          updatedAt: null,
          value: { state: 'on', fromVersionId: null },
        },
        { classId: 250, featureId: 1, market: 'TW', updatedAt: null, value: { state: 'off' } },
      ],
      reason: 'Ready.',
    });
  });

  it('sets all classes for all markets and leaves the exceptions', () => {
    const own = [...values, makeServerValue(250, 'off', { market: 'TW' })];
    const draft = setAllClasses(EMPTY, own, model, from8);
    expect(draft.entries.map((e) => [e.classId, e.market])).toEqual([
      [250, ''],
      [600, ''],
    ]);
  });

  it('finds what went away meanwhile and keeps the rest', () => {
    let draft = setAllClasses(EMPTY, values, model, from8);
    draft = setServerChoice(draft, values, tw25, OFF);
    const retired = makeModel({ classes: [C25, { ...C60, retiredAt: T2 }] });
    expect(kinds(draft, retired)).toEqual(['ready 2', 'classGone 1']);
    expect(kinds(draft, makeModel({ markets: ['TH'] }))).toEqual(['ready 2', 'marketGone 1']);
    // Retired or deleted: it must be chosen again.
    const gone = ['ready 1', 'unfinished 2', 'versionGone 2'];
    expect(kinds(draft, model, values, [V7, { ...V8, retired: true }])).toEqual(gone);
    expect(kinds(draft, model, values, [V7])).toEqual(gone);
  });

  it('keeps a retired version where it is stored, but not for another line', () => {
    const old = [makeServerValue(250, V8, { updatedAt: T1 })];
    const versions = [V7, { ...V8, retired: true }];
    const back = setServerChoice(setServerChoice(EMPTY, old, all25, OFF), old, all25, from8);
    expect(back.entries).toEqual([]);
    const other = setServerChoice(EMPTY, old, { cls: C60, market: '' }, from8);
    expect(kinds(other, model, old, versions)).toEqual(['unfinished 1', 'versionGone 1']);
  });

  it('takes away a value left from a market the model no longer has', () => {
    const left = [makeServerValue(250, 'off', { market: 'VN', updatedAt: T1 })];
    const draft = setServerChoice(EMPTY, left, { cls: C25, market: 'VN' }, { state: 'clear' });
    expect(kinds(draft, model, left)).toEqual(['ready 1']);
  });

  it('is no change any more when somebody else saved the same', () => {
    const draft = setServerChoice(EMPTY, values, all25, OFF);
    expect(kinds(draft, model, [makeServerValue(250, 'off', { updatedAt: T2 })])).toEqual([]);
  });

  it('keeps mine on top of the values the server named, or takes theirs', () => {
    let draft = setServerChoice(EMPTY, values, all25, OFF);
    draft = setServerChoice(draft, values, { cls: C60, market: '' }, OFF);
    const stale: CatalogStaleServerValueDTO[] = [
      {
        classId: 250,
        classCode: 'ACU25X',
        featureId: 1,
        featureName: 'Air card',
        market: '',
        value: makeServerValue(250, V8, { updatedAt: T2 }),
        changedBy: LEAD,
        changedAt: T2,
      },
    ];
    expect(keepMine(draft, stale).entries.map((e) => e.seen)).toEqual([T2, null]);
    expect(keepMine(draft, [{ ...stale[0]!, value: null }]).entries[0]!.seen).toBeNull();
    expect(takeTheirs(draft, stale).entries.map((e) => e.classId)).toEqual([600]);
  });

  it('comes back from the browser, unfinished lines too, and ignores anything else', () => {
    let draft = setServerChoice(EMPTY, values, all25, { state: 'on' });
    draft = setServerChoice(draft, values, tw25, { state: 'open' });
    expect(parseServerDraft(serializeServerDraft(draft))).toEqual(draft);
    expect(serializeServerDraft({ ...EMPTY, reason: ' ' })).toBeNull();
    for (const raw of [null, 'x', '[]', '{"entries":[{}],"reason":""}'])
      expect(parseServerDraft(raw)).toEqual(EMPTY);
  });
});
