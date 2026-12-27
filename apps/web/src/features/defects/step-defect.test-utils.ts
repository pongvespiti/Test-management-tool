import type { DefectDTO } from '@tmt/shared';
import {
  alice,
  bob,
  makeAttachment,
  makeDefect,
  makeDetail,
  makeRun,
  makeRunCase,
} from '../runs/test-fixtures';

/** A defect logged from NG step 2 of run case 103, with a reference picture and a step picture. */
export const stepDefect: DefectDTO = makeDefect({
  id: 12,
  key: 'BUG-12',
  title: '[UOT-003] Home shows the room temperature',
  steps:
    'Precondition:\nPhone A is signed in\n\n1. Open the app\n→ 2. Look at the room card  [FAILED]\n3. Switch to dark mode',
  expected: 'Set point 25.5°',
  actual: 'Step 2 (NG): Set point shows 25°',
  sourceStepIndex: 1,
  links: [
    {
      id: 41,
      runCaseId: 103,
      testCaseId: 9,
      runId: 7,
      runCode: 'RUN-2',
      planId: 2,
      planDocNo: '26TR-TEAM-11-001',
      caseDisplayId: 'UOT-003',
      caseCode: '2-1',
      caseTitle: 'Room card',
      resultStatus: 'ng',
      sourceStepIndex: 1,
    },
  ],
  attachments: [
    makeAttachment({
      id: 'ref1',
      entityType: 'defect',
      entityId: 12,
      fileName: 'reference.png',
      role: 'expected_screen',
      // Attached to the test case by Bob, copied by Alice, who logged the defect.
      originalBy: bob,
    }),
    makeAttachment({
      id: 'act1',
      entityType: 'defect',
      entityId: 12,
      fileName: 'evidence.png',
      role: 'actual_screen',
    }),
    makeAttachment({
      id: 'log1',
      entityType: 'defect',
      entityId: 12,
      fileName: 'log.txt',
      mimeType: 'text/plain',
    }),
  ],
});

const runCase = makeRunCase({
  id: 103,
  runId: 7,
  displayId: 'UOT-003',
  title: 'Room card',
  status: 'ng',
  executedBy: alice,
  executedAt: '2026-12-15T03:42:00.000Z',
  stepResults: [
    { status: 'ok', actual: '' },
    { status: 'ng', actual: 'Shows 25°' },
    { status: 'untested', actual: '' },
  ],
});

/** The run and run case the card reads for tester, time, build and step result. */
export const stepDefectApi = {
  'GET /projects/3/runs/7': makeRun({
    id: 7,
    code: 'RUN-2',
    scenario: 'Unit operation test',
    build: { id: 8, name: '1.0.0(2.0.0)' },
  }),
  'GET /projects/3/run-cases/103': makeDetail(runCase),
};
