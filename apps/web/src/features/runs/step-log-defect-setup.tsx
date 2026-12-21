import type { RunCaseDTO } from '@tmt/shared';
import type { ApiCall } from '../cases/test-utils';
import { renderRun, savedRow } from './run-test-setup';
import { alice, makeAttachment, makeDefect, makeDetail, makeRunCase } from './test-fixtures';

export const STEPS = [
  { action: 'Open the app', expected: 'Home opens', sharedStepName: null },
  { action: 'Look at the room card', expected: 'Set point shown', sharedStepName: null },
];
export const ng = (patch: Partial<RunCaseDTO> = {}) =>
  makeRunCase({
    id: 105,
    displayId: 'UI-021',
    title: 'Home shows the room temperature',
    template: 'steps',
    procedure: null,
    expected: null,
    testCaseId: 9,
    steps: STEPS,
    stepResults: [
      { status: 'ok', actual: '' },
      { status: 'ng', actual: 'Shows 25 without the decimal' },
    ],
    status: 'ng',
    ...patch,
  });

export const reference = makeAttachment({
  id: 'ref1',
  entityType: 'test_case',
  fileName: 'ref.png',
});
export const evidence = makeAttachment({
  id: 'ev1',
  entityId: 105,
  stepIndex: 1,
  fileName: 'ev.png',
});
export const video = makeAttachment({
  id: 'vid1',
  entityId: 105,
  stepIndex: 1,
  mimeType: 'video/mp4',
  fileName: 'rec.mp4',
});
export const elsewhere = makeAttachment({
  id: 'oth1',
  entityId: 105,
  stepIndex: 0,
  fileName: 'o.png',
});

export function open(
  rc: RunCaseDTO,
  role: 'tester' | 'viewer' = 'tester',
  handlers: Record<string, unknown> = {},
) {
  return renderRun(`/projects/3/runs/7?case=${rc.id}`, {
    role,
    handlers: {
      'GET /projects/3/runs/7/cases': [rc],
      [`GET /projects/3/run-cases/${rc.id}`]: makeDetail(rc, { caseCreatedBy: alice }),
      [`PUT /projects/3/run-cases/${rc.id}/result`]: savedRow(rc),
      'GET /projects/3/attachments': (c: ApiCall) =>
        c.query.get('entityType') === 'test_case' ? [reference] : [evidence, video, elsewhere],
      'POST /projects/3/defects': makeDefect({ id: 40, key: 'BUG-40' }),
      ...handlers,
    },
  });
}
