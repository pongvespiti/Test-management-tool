import { describe, expect, it } from '@jest/globals';
import {
  ATTACHMENT_ROLES,
  createDefectRequestSchema,
  MAX_DEFECT_COPY_ATTACHMENTS,
} from '../src/index';

const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;

describe('createDefectRequestSchema (defect from a step)', () => {
  it('accepts a step and files together with a run case', () => {
    const body = createDefectRequestSchema.parse({
      title: 'x',
      runCaseId: 5,
      stepIndex: 0,
      copyAttachmentIds: [id(1), id(2)],
    });
    expect(body).toMatchObject({ runCaseId: 5, stepIndex: 0 });
    expect(body.copyAttachmentIds).toHaveLength(2);
  });

  it('refuses a step or files without a run case', () => {
    const noCase = createDefectRequestSchema.safeParse({ title: 'x', stepIndex: 1 });
    expect(noCase.success).toBe(false);
    const files = createDefectRequestSchema.safeParse({ title: 'x', copyAttachmentIds: [id(1)] });
    expect(files.success).toBe(false);
  });

  it('refuses a negative step, bad ids, duplicates and too many files', () => {
    const bad = (extra: object) =>
      createDefectRequestSchema.safeParse({ title: 'x', runCaseId: 5, ...extra }).success;
    expect(bad({ stepIndex: -1 })).toBe(false);
    expect(bad({ copyAttachmentIds: ['nope'] })).toBe(false);
    expect(bad({ copyAttachmentIds: [id(1), id(1)] })).toBe(false);
    const many = Array.from({ length: MAX_DEFECT_COPY_ATTACHMENTS + 1 }, (_, i) => id(i));
    expect(bad({ copyAttachmentIds: many })).toBe(false);
    expect(bad({ copyAttachmentIds: many.slice(0, MAX_DEFECT_COPY_ATTACHMENTS) })).toBe(true);
  });

  it('knows the two screen roles', () => {
    expect(ATTACHMENT_ROLES).toEqual(['expected_screen', 'actual_screen']);
  });
});
