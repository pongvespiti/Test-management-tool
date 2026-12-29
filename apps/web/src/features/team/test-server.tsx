/** A fake server and the shortcuts of the hand-out tests. */
import type { TeamAssignRunsInput, TeamRunDTO } from '@tmt/shared';
import { screen } from '@testing-library/react';
import { mockApi } from '@/features/cases/test-utils';
import { makeProject, renderWithProviders } from '@/test/render';
import { pickOf } from './picks';
import { TeamPage } from './team-page';
import {
  ann,
  makeGroup,
  makeTeamLoad,
  makeTeamRun,
  makeTeamRuns,
  makeTeamTopics,
  tom,
} from './test-fixtures';

export const free = makeTeamRun({ id: 8, code: 'KR_02', tester: null });
export const held = makeTeamRun({ id: 7, code: 'KR_01' });

export type Call = { body: unknown; query: URLSearchParams };

/** A server that stores testers, so that the lists and the answers agree. */
export function server(extra: Record<string, unknown> = {}) {
  const runs = new Map<number, TeamRunDTO>([free, held].map((r) => [r.id, r]));
  const users = [tom, ann];
  const found = (q: URLSearchParams) =>
    [...runs.values()].filter(
      (r) => (q.get('view') !== 'noTester' || !r.tester) && r.code.includes(q.get('q') ?? ''),
    );
  const assign = ({ body }: Call) => ({
    results: (body as TeamAssignRunsInput).items.map((item) => {
      const run = runs.get(item.runId)!;
      const tester = users.find((u) => u.id === item.testerId) ?? null;
      const dueDate = item.dueDate === undefined ? run.dueDate : item.dueDate;
      runs.set(run.id, { ...run, tester, dueDate });
      return { runId: run.id, outcome: 'given', testerId: item.testerId, dueDate };
    }),
  });
  return mockApi({
    'GET /projects/3/team/topics': ({ query }: Call) => {
      const n = found(query).length;
      const group = makeGroup({ matching: n });
      return makeTeamTopics({
        topics: n
          ? [
              {
                topic: 'Remote control',
                ...group,
                suites: [{ suite: held.suite, ...group }],
              },
            ]
          : [],
      });
    },
    'GET /projects/3/team/load': makeTeamLoad(),
    'GET /projects/3/team/runs': ({ query }: Call) => makeTeamRuns(found(query)),
    'GET /projects/3/team/selection': ({ query }: Call) => ({
      today: '2026-11-01',
      runs: found(query).map(pickOf),
    }),
    'GET /projects/3/runs/assignees': users,
    'POST /projects/3/team/assign-runs': assign,
    ...extra,
  } as never);
}

export const open = () =>
  renderWithProviders(<TeamPage />, { project: makeProject({ myRole: 'lead' }) });

export const posts = (api: ReturnType<typeof server>) =>
  api.find('POST', '/projects/3/team/assign-runs').map((c) => c.body as TeamAssignRunsInput);

export const panel = () => screen.findByRole('region', { name: 'Assign runs' });
export const title = () => screen.findByRole('checkbox', { name: 'Tick every run shown' });
