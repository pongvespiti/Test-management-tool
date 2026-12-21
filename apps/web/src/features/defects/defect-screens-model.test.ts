import { describe, expect, it } from '@jest/globals';
import { makeAttachment } from '../runs/test-fixtures';
import { failingLineText, hasScreens, screenOf, sourceLink } from './defect-screens-model';
import { stepDefect } from './step-defect.test-utils';

describe('screenOf / hasScreens', () => {
  const files = stepDefect.attachments;
  it('picks the picture of each role', () => {
    expect(screenOf(files, 'expected_screen')?.id).toBe('ref1');
    expect(screenOf(files, 'actual_screen')?.id).toBe('act1');
    expect(hasScreens(files)).toBe(true);
  });
  it('ignores plain files, and a role file that is not an image', () => {
    const odd = [
      makeAttachment({ id: 'v', role: 'actual_screen', mimeType: 'video/mp4' }),
      makeAttachment({ id: 'p', role: null }),
    ];
    expect(screenOf(odd, 'actual_screen')).toBeNull();
    expect(hasScreens(odd)).toBe(false);
    expect(hasScreens([])).toBe(false);
  });
  it('is true with only one of the two pictures', () => {
    expect(hasScreens([files[1]!])).toBe(true);
  });
});

describe('sourceLink', () => {
  const link = stepDefect.links[0]!;
  it('prefers the link made from a step', () => {
    const caseLink = { ...link, id: 40, sourceStepIndex: null };
    expect(sourceLink({ links: [caseLink, link] })?.id).toBe(41);
  });
  it('falls back to the first live link, and is null without one', () => {
    const caseLink = { ...link, id: 40, sourceStepIndex: null };
    expect(sourceLink({ links: [caseLink] })?.id).toBe(40);
    expect(sourceLink({ links: [{ ...link, runCaseId: null, runId: null }] })).toBeNull();
    expect(sourceLink({ links: [] })).toBeNull();
  });
});

describe('failingLineText', () => {
  it('returns the marked line as stored, so the marker can be drawn', () => {
    expect(failingLineText(stepDefect.steps)).toBe('→ 2. Look at the room card  [FAILED]');
  });
  it('is null when no line is marked or there is no text', () => {
    expect(failingLineText('1. a\n2. b')).toBeNull();
    expect(failingLineText(null)).toBeNull();
  });
});
