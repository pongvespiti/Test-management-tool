'use client';

import type { CatalogProposalDTO, CatalogRunRefDTO } from '@tmt/shared';
import { TriangleAlert } from 'lucide-react';
import { RichText } from '@/components/common/rich-text';
import { useT } from '@/lib/i18n';
import { RunNames } from '../run-names';
import { RunCode } from './proposal-parts';

/** What a request says of its runs, on every page that shows it. */

/** The run to name for a request in a short text: the first left when its own was read again. */
export const runCodeOf = ({
  evidence,
  runLeftAt,
  runs,
}: Pick<CatalogProposalDTO, 'evidence' | 'runLeftAt' | 'runs'>): string =>
  (runLeftAt !== null && runs[0]?.runCode) || evidence.runCode;

/** The runs of a request come oldest test first; every sentence names the newest first. */
export const newestFirst = (runs: readonly CatalogRunRefDTO[]): CatalogRunRefDTO[] =>
  runs.toReversed();

/** "Read in RUN-18", or what became of that run meanwhile. */
export function RequestRun({ proposal }: { proposal: CatalogProposalDTO }) {
  const { evidence, runLeftAt, runKeepsId, runs } = proposal;
  const run = <RunCode evidence={evidence} />;
  if (runLeftAt !== null)
    return runs.length > 0 ? (
      <RichText
        text="{run} was read again; the request goes on for {runs}"
        values={{ run, runs: <RunNames runs={newestFirst(runs)} /> }}
      />
    ) : (
      <RichText text="{run} was read again" values={{ run }} />
    );
  return (
    <RichText
      text={runKeepsId ? '{run} keeps the ID as it was recorded' : 'Read in {run}'}
      values={{ run }}
    />
  );
}

/** Before a request ends without a set: these units cannot be read again. */
export function CompletedPlanNotice({
  runs,
  canApprove,
}: {
  /** Those whose reading belongs to the request. */
  runs: readonly CatalogRunRefDTO[];
  /** The person can put the IDs right and approve instead. */
  canApprove: boolean;
}) {
  const t = useT();
  const closed = newestFirst(runs.filter((run) => run.planCompleted));
  if (closed.length === 0) return null;
  // The plan of another project is not spoken of.
  const own = closed.filter((run) => run.place !== null);
  const others = closed.filter((run) => run.place === null);
  return (
    <p className="flex items-start gap-2 text-sm">
      <TriangleAlert aria-hidden className="mt-0.5 size-4 flex-none text-warning" />
      <span className="min-w-0 [overflow-wrap:anywhere]">
        {own.length > 0 && (
          <RichText
            text={
              own.length === 1
                ? 'The plan of {runs} is completed, so its unit cannot be read again.'
                : 'The plans of {runs} are completed, so their units cannot be read again.'
            }
            values={{ runs: <RunNames runs={own} /> }}
          />
        )}{' '}
        {others.length > 0 && (
          <RichText
            text={
              others.length === 1
                ? 'The unit of {runs} cannot be read again.'
                : 'The units of {runs} cannot be read again.'
            }
            values={{ runs: <RunNames runs={others} /> }}
          />
        )}{' '}
        {canApprove && t('You can put the IDs right and approve instead.')}
      </span>
    </p>
  );
}
