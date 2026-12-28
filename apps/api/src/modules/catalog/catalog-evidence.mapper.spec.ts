import { describe, expect, it } from '@jest/globals';
import { toCatalogEvidenceDTO, toCatalogProposalRefDTO } from './catalog-evidence.mapper.js';
import {
  evidenceAppVersion,
  type EvidenceRow,
  type EvidenceRunRow,
} from './catalog-evidence.queries.js';
import type { CatalogReader } from './catalog-reader.service.js';

const SENDER = 5;
const PROJECT = 7;
const day = (date: string) => new Date(date);

const run = (testedDate: Date | null, releasedOn: Date | null) =>
  ({
    code: 'RUN-6',
    planId: 3,
    testedDate,
    environment: [
      { label: 'Wi-Fi adapter', value: 'Adapter B' },
      { label: 'Router', value: ' ' },
    ],
    plan: {
      docNo: 'DOC-6',
      project: { key: 'NEW' },
      release: { appVersion: { name: '1.2', releasedOn } },
    },
  }) as unknown as EvidenceRunRow;

const row = (more: object = {}) =>
  ({
    id: 1,
    kind: 'id_correction',
    origin: 'classes',
    status: 'rejected',
    note: 'Note',
    decisionNote: 'Reason',
    createdById: SENDER,
    runId: 9,
    runProjectId: PROJECT,
    evidenceNo: 'E-9',
    runCode: 'RUN-5',
    runPlanDocNo: 'DOC-5',
    runProjectKey: 'OLD',
    runTestedOn: day('2026-05-01'),
    runAppVersion: { name: '1.1', testBuild: false },
    run: run(day('2026-05-20'), day('2026-06-01')),
    ...more,
  }) as unknown as EvidenceRow;
const deleted = { run: null, runId: null };

const reader = (more: Partial<CatalogReader> = {}): CatalogReader => ({
  userId: 1,
  isAdmin: false,
  edit: false,
  projectIds: new Set(),
  timeZone: 'UTC',
  ...more,
});
const seen = (p: EvidenceRow, who: CatalogReader) => {
  const ref = toCatalogProposalRefDTO(p, who);
  return {
    sender: !ref.senderHidden,
    texts: [ref.note, ref.decisionNote],
    place: ref.evidence.place !== null,
  };
};
const ALL = ['Note', 'Reason'];
const NONE = [null, null];

describe('the evidence of a request', () => {
  it.each([
    ['a member', { projectIds: new Set([PROJECT]) }, { sender: true, texts: ALL, place: true }],
    ['an admin', { isAdmin: true, edit: true }, { sender: true, texts: ALL, place: true }],
    ['who decides elsewhere', { edit: true }, { sender: true, texts: ALL, place: false }],
    ['the sender', { userId: SENDER }, { sender: true, texts: ALL, place: false }],
    ['anybody else', { projectIds: new Set([8]) }, { sender: false, texts: NONE, place: false }],
  ])('shows %s what the table says', (_, who, expected) => {
    expect(seen(row(), reader(who))).toEqual(expected);
    // The copies obey the same rule.
    expect(seen(row(deleted), reader(who))).toEqual(expected);
  });

  it('has no members once the project is gone', () => {
    const gone = row({ ...deleted, runProjectId: null });
    const member = { projectIds: new Set([PROJECT]) };
    expect(seen(gone, reader(member))).toEqual({ sender: false, texts: NONE, place: false });
    expect(seen(gone, reader({ isAdmin: true })).place).toBe(true);
  });

  it('is that of the run while it exists, then that of the copies', () => {
    const admin = reader({ isAdmin: true });
    expect(toCatalogEvidenceDTO(row(), admin)).toEqual({
      evidenceNo: 'E-9',
      runCode: 'RUN-6',
      testedOn: '2026-05-20',
      appVersion: { name: '1.2', testBuild: true },
      runDeleted: false,
      place: {
        projectId: PROJECT,
        projectKey: 'NEW',
        planId: 3,
        planDocNo: 'DOC-6',
        runId: 9,
        environment: [{ label: 'Wi-Fi adapter', value: 'Adapter B' }],
      },
    });
    expect(toCatalogEvidenceDTO(row(deleted), admin)).toMatchObject({
      runCode: 'RUN-5',
      testedOn: '2026-05-01',
      appVersion: { name: '1.1', testBuild: false },
      runDeleted: true,
      place: { projectKey: 'OLD', planId: null, planDocNo: 'DOC-5', runId: null, environment: [] },
    });
  });
});

it.each([
  ['before its release', '2026-05-31', '2026-06-01', true],
  ['on its release day', '2026-06-01', '2026-06-01', false],
  ['of a version that is not released', '2026-06-01', null, true],
  ['without a test date, not released', null, null, true],
  ['without a test date, released', null, '2026-06-01', false],
])('a test %s: test build %#', (_, tested, released, testBuild) => {
  const row = run(tested ? day(tested) : null, released ? day(released) : null);
  expect(evidenceAppVersion(row)).toEqual({ name: '1.2', testBuild });
});
