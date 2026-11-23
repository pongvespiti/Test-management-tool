import { describe, expect, it } from '@jest/globals';
import {
  can,
  createCommentSchema,
  planReviewStatus,
  requiredRole,
  reviewStatusLabel,
  reviewTopicSchema,
  signatureSchema,
  statusOfSlots,
} from '../src';

describe('report review rights', () => {
  it('splits Make / Check / Approve between tester, lead and manager', () => {
    expect(can('manager', 'approveReports')).toBe(true);
    expect(can('lead', 'approveReports')).toBe(false);
    expect(can('lead', 'checkReports')).toBe(true);
    expect(can('manager', 'checkReports')).toBe(false);
    expect(can('tester', 'submitReports')).toBe(true);
    expect(can('manager', 'submitReports')).toBe(false);
    expect(requiredRole('approveReports')).toBe('manager');
  });

  it('derives the status from the signed boxes', () => {
    expect(statusOfSlots({ made: false, checked: false, approved: false })).toBe('draft');
    expect(statusOfSlots({ made: true, checked: false, approved: false })).toBe('submitted');
    expect(statusOfSlots({ made: true, checked: true, approved: false })).toBe('checked');
    expect(statusOfSlots({ made: false, checked: false, approved: true })).toBe('approved');
  });

  it('takes PNG or JPEG signatures only', () => {
    expect(signatureSchema.safeParse({ image: 'data:image/png;base64,iVBO' }).success).toBe(true);
    expect(signatureSchema.safeParse({ image: 'data:image/svg+xml;base64,PHN2' }).success).toBe(
      false,
    );
  });

  it('lets managers edit report texts and comment, but not results', () => {
    expect(can('manager', 'editReports')).toBe(true);
    expect(can('manager', 'commentReports')).toBe(true);
    expect(can('viewer', 'commentReports')).toBe(false);
    expect(can('viewer', 'editReports')).toBe(false);
    expect(can('manager', 'writePlans')).toBe(false);
    expect(can('manager', 'execute')).toBe(false);
  });
});

describe('review status of printouts', () => {
  it('labels one report', () => {
    expect(reviewStatusLabel(null)).toBe('Draft');
    expect(reviewStatusLabel({ status: 'approved' })).toBe('Approved');
  });

  it('approves a whole plan only when every topic is approved', () => {
    const reviews = [
      { topic: 'Unit operation', status: 'approved' as const },
      { topic: 'App install', status: 'draft' as const },
    ];
    expect(planReviewStatus(reviews, ['Unit operation', 'App install'])).toBe('Draft');
    expect(planReviewStatus(reviews, ['unit operation '])).toBe('Approved');
    expect(planReviewStatus(reviews, [])).toBe('Draft');
  });
});

describe('review schemas', () => {
  it('takes replies on test report comments', () => {
    expect(
      createCommentSchema.parse({
        entityType: 'topic_report',
        entityId: '4',
        body: ' ok ',
        parentId: 9,
      }),
    ).toEqual({ entityType: 'topic_report', entityId: 4, body: 'ok', parentId: 9 });
    expect(reviewTopicSchema.safeParse({ topic: '  ' }).success).toBe(false);
  });
});
