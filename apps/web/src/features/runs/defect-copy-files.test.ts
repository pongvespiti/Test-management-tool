import { describe, expect, it } from '@jest/globals';
import { actualScreenId, copyFileOptions, selectedCopyIds } from './defect-copy-files';
import { makeAttachment } from './test-fixtures';

const ref = makeAttachment({ id: 'ref1', entityType: 'test_case', fileName: 'ref.png' });
const refPdf = makeAttachment({ id: 'ref2', entityType: 'test_case', mimeType: 'application/pdf' });
const shot = makeAttachment({ id: 's1', stepIndex: 1 });
const shot2 = makeAttachment({ id: 's2', stepIndex: 1 });
const video = makeAttachment({ id: 'v1', stepIndex: 1, mimeType: 'video/mp4', fileName: 'a.mp4' });
const otherStep = makeAttachment({ id: 'o1', stepIndex: 0 });
const caseLevel = makeAttachment({ id: 'o2', stepIndex: null });

describe('copyFileOptions', () => {
  const list = copyFileOptions([ref, refPdf], [otherStep, video, shot, shot2, caseLevel], 1);

  it('lists case pictures, then the failing step, then the rest, in that order', () => {
    expect(list.map((o) => [o.attachment.id, o.kind])).toEqual([
      ['ref1', 'reference'],
      ['v1', 'step'],
      ['s1', 'step'],
      ['s2', 'step'],
      ['o1', 'other'],
      ['o2', 'other'],
    ]);
  });

  it('leaves non-picture reference files out', () => {
    expect(list.some((o) => o.attachment.id === 'ref2')).toBe(false);
  });

  it('marks the case picture as the expected and the first step picture as the actual screen', () => {
    expect(list.filter((o) => o.screen).map((o) => [o.attachment.id, o.screen])).toEqual([
      ['ref1', 'expected'],
      ['s1', 'actual'],
    ]);
  });

  it('ticks the case pictures and the step files at first, not the others', () => {
    expect(list.filter((o) => o.defaultOn).map((o) => o.attachment.id)).toEqual([
      'ref1',
      'v1',
      's1',
      's2',
    ]);
  });
});

describe('selectedCopyIds', () => {
  const list = copyFileOptions([ref], [shot, otherStep], 1);
  it('applies unticks and ticks by hand', () => {
    expect(selectedCopyIds(list, new Set(['ref1']), new Set(['o1']), 20)).toEqual(['s1', 'o1']);
  });
  it('never returns more than the limit', () => {
    expect(selectedCopyIds(list, new Set(), new Set(['o1']), 2)).toEqual(['ref1', 's1']);
    expect(selectedCopyIds(list, new Set(), new Set(), 0)).toEqual([]);
  });
});

describe('actualScreenId', () => {
  const list = copyFileOptions([ref], [video, shot, shot2, otherStep], 1);
  it('is the first ticked picture of the failing step', () => {
    expect(actualScreenId(list, ['ref1', 'v1', 's1', 's2'])).toBe('s1');
  });
  it('moves to the next picture when the first is unticked, like the API', () => {
    expect(actualScreenId(list, ['ref1', 's2'])).toBe('s2');
  });
  it('is none without a ticked step picture', () => {
    expect(actualScreenId(list, ['ref1', 'v1', 'o1'])).toBeNull();
  });
});
