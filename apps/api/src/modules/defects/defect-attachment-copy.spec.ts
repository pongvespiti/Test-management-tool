import { beforeEach, describe, expect, it } from '@jest/globals';
import { attachmentRow } from '../../../test/unit/fixtures.js';
import { createPrismaMock, type PrismaMock } from '../../../test/unit/prisma-mock.js';
import { loadCopySources, planCopies } from './defect-attachment-copy.js';

const png = (over: object) => attachmentRow({ mimeType: 'image/png', ...over });

describe('planCopies', () => {
  it('marks test case pictures expected and the first step picture actual', () => {
    const plan = planCopies(
      [
        png({ id: 'ref', entityType: 'test_case', entityId: 9 }),
        png({ id: 'caseLevel', entityType: 'run_case', entityId: 5, stepIndex: null }),
        png({ id: 'otherStep', entityType: 'run_case', entityId: 5, stepIndex: 0 }),
        png({ id: 'shot1', entityType: 'run_case', entityId: 5, stepIndex: 1 }),
        png({ id: 'shot2', entityType: 'run_case', entityId: 5, stepIndex: 1 }),
        attachmentRow({ id: 'log', entityType: 'run_case', entityId: 5, stepIndex: 1 }),
      ],
      1,
    );
    expect(plan.map((p) => [p.source.id, p.role])).toEqual([
      ['ref', 'expected_screen'],
      ['caseLevel', null],
      ['otherStep', null],
      ['shot1', 'actual_screen'],
      ['shot2', null],
      ['log', null],
    ]);
  });

  it('gives no actual screen when no step is given or a reference is not a picture', () => {
    const plan = planCopies(
      [
        attachmentRow({ id: 'doc', entityType: 'test_case', mimeType: 'application/pdf' }),
        png({ id: 'shot', entityType: 'run_case', stepIndex: 1 }),
      ],
      undefined,
    );
    expect(plan.map((p) => p.role)).toEqual([null, null]);
  });
});

describe('loadCopySources', () => {
  let mock: PrismaMock;
  beforeEach(() => {
    mock = createPrismaMock();
  });

  it('returns the files in the order sent, looked up in this project and these owners', async () => {
    mock.db.attachment.findMany.mockResolvedValue([
      attachmentRow({ id: 'a' }),
      attachmentRow({ id: 'b' }),
    ]);
    const rows = await loadCopySources(mock.db, 10, { id: 5, testCaseId: 9 }, ['b', 'a']);
    expect(rows.map((r) => r.id)).toEqual(['b', 'a']);
    expect(mock.db.attachment.findMany).toHaveBeenCalledWith({
      where: {
        id: { in: ['b', 'a'] },
        projectId: 10,
        OR: [
          { entityType: 'run_case', entityId: 5 },
          { entityType: 'test_case', entityId: 9 },
        ],
      },
    });
  });

  it('refuses a file that is not of the run case or test case', async () => {
    mock.db.attachment.findMany.mockResolvedValue([attachmentRow({ id: 'a' })]);
    await expect(
      loadCopySources(mock.db, 10, { id: 5, testCaseId: null }, ['a', 'foreign']),
    ).rejects.toMatchObject({ code: 'BAD_ATTACHMENT' });
  });

  it('asks nothing when no file is chosen', async () => {
    await expect(loadCopySources(mock.db, 10, { id: 5, testCaseId: 9 }, [])).resolves.toEqual([]);
    expect(mock.db.attachment.findMany).not.toHaveBeenCalled();
  });
});
