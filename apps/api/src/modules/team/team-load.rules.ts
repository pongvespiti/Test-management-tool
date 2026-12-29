/** Load per person: every run and case of the release choice counted once per row and in total. */
import { runCanChangeHands, type TeamLoadNumbersDTO } from '@tmt/shared';
import type { CaseCell, RunFacts } from './team.facts.js';
import type { ReleaseScope } from './team.rules.js';

/** Running sums of one row. */
interface Tally {
  numbers: TeamLoadNumbersDTO;
  byRelease: Map<number | null, number>;
  inOthers: Set<number>;
}

function emptyTally(): Tally {
  return {
    numbers: {
      runs: { all: 0, done: 0, open: 0, overdue: 0, completedUnfinished: 0 },
      cases: { total: 0, tested: 0, ng: 0, recent: 0 },
      left: { cases: 0, minutes: 0, withoutEstimate: 0, byRelease: [], allActive: 0 },
      inOthers: { runs: 0, cases: 0, casesLeft: 0 },
    },
    byRelease: new Map(),
    inOthers: new Set(),
  };
}

function addRun({ numbers: { runs } }: Tally, run: RunFacts): void {
  runs.all += 1;
  if (run.state === 'done') runs.done += 1;
  else if (runCanChangeHands(run)) runs.open += 1;
  else runs.completedUnfinished += 1;
  if (run.overdue) runs.overdue += 1;
}

const isLeft = (run: RunFacts, cell: CaseCell) =>
  cell.status === 'untested' && run.planStatus !== 'completed';

function addCell(tally: Tally, run: RunFacts, cell: CaseCell): void {
  const { cases, left, inOthers } = tally.numbers;
  cases.total += cell.cases;
  if (cell.status !== 'untested') cases.tested += cell.cases;
  if (cell.status === 'ng') cases.ng += cell.cases;
  cases.recent += cell.recent;
  if (isLeft(run, cell)) {
    left.cases += cell.cases;
    left.minutes += cell.minutes;
    left.withoutEstimate += cell.withoutEstimate;
    tally.byRelease.set(run.releaseId, (tally.byRelease.get(run.releaseId) ?? 0) + cell.cases);
  }
  if (cell.assigneeId !== null && cell.assigneeId !== run.testerId) {
    inOthers.cases += cell.cases;
    if (isLeft(run, cell)) inOthers.casesLeft += cell.cases;
    tally.inOthers.add(run.id);
  }
}

function finish({ numbers, byRelease, inOthers }: Tally): TeamLoadNumbersDTO {
  numbers.left.byRelease = [...byRelease].map(([releaseId, cases]) => ({ releaseId, cases }));
  numbers.inOthers.runs = inOthers.size;
  return numbers;
}

export interface Load {
  /** Key null = runs without a tester and cases nobody has. */
  rows: Map<number | null, TeamLoadNumbersDTO>;
  total: TeamLoadNumbersDTO;
}

/**
 * `people`: who gets a row even without work. `scope` is what is shown; `allActive` is counted over
 * the active releases and releaseless plans whatever is shown.
 */
export function loadOf(
  runs: readonly RunFacts[],
  scope: ReleaseScope,
  active: ReleaseScope,
  people: Iterable<number>,
): Load {
  const rows = new Map<number | null, Tally>([[null, emptyTally()]]);
  const total = emptyTally();
  const rowOf = (id: number | null) => {
    let tally = rows.get(id);
    if (!tally) rows.set(id, (tally = emptyTally()));
    return tally;
  };
  for (const id of people) rowOf(id);
  for (const run of runs.filter((r) => scope.has(r.releaseId))) {
    addRun(rowOf(run.testerId), run);
    addRun(total, run);
    for (const cell of run.cells) {
      addCell(rowOf(cell.assigneeId ?? run.testerId), run, cell);
      addCell(total, run, cell);
    }
  }
  for (const run of runs.filter((r) => active.has(r.releaseId))) {
    for (const cell of run.cells.filter((c) => isLeft(run, c))) {
      const row = rows.get(cell.assigneeId ?? run.testerId);
      if (row) row.numbers.left.allActive += cell.cases;
      total.numbers.left.allActive += cell.cases;
    }
  }
  return { rows: new Map([...rows].map(([id, t]) => [id, finish(t)])), total: finish(total) };
}
