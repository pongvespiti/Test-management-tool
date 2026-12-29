'use client';

import type { TeamReleaseChoice, TeamSuiteDTO } from '@tmt/shared';
import { Button } from '@/components/ui/button';
import { formatNumber } from '@/lib/format';
import { useT } from '@/lib/i18n';
import { useTeamRuns } from '@/services/team';
import { useHand } from './hand-context';
import { loadedRuns, RunRows, RunsStatus } from './run-list';
import { TOUCH } from './team-grid';

/**
 * The runs of an opened sub topic: the unfinished ones at once, the done ones folded behind
 * "N runs done" and only asked for when that is opened.
 */
export function SuiteRuns({
  projectId,
  release,
  suite,
  doneOpen,
  onToggleDone,
}: {
  projectId: number;
  release: TeamReleaseChoice | undefined;
  suite: TeamSuiteDTO;
  doneOpen: boolean;
  onToggleDone: () => void;
}) {
  const t = useT();
  const { handouts } = useHand();
  const { id: suiteId, name } = suite.suite;
  const unfinished = suite.runs > suite.done;
  const open = useTeamRuns(projectId, { release, suiteId, view: 'unfinished' }, unfinished);
  const done = useTeamRuns(projectId, { release, suiteId, state: 'done' }, doneOpen);
  return (
    <>
      {unfinished && (
        <>
          <RunRows
            projectId={projectId}
            runs={handouts.shown(loadedRuns(open), (r) => r.suite.id === suiteId)}
            label={t('Runs of {name}', { name })}
          />
          <RunsStatus query={open} />
        </>
      )}
      {suite.done > 0 && (
        <div className="border-t px-4 py-1.5 @xl:pl-14">
          <Button
            variant="ghost"
            size="sm"
            className={TOUCH}
            aria-expanded={doneOpen}
            onClick={onToggleDone}
          >
            {t('{count} runs done', { count: formatNumber(suite.done) })}
          </Button>
        </div>
      )}
      {doneOpen && suite.done > 0 && (
        <>
          <RunRows
            projectId={projectId}
            runs={loadedRuns(done)}
            label={t('Done runs of {name}', { name })}
          />
          <RunsStatus query={done} />
        </>
      )}
    </>
  );
}
