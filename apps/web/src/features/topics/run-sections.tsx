'use client';

import type { TopicRunDTO } from '@tmt/shared';
import Link from 'next/link';
import { useState } from 'react';
import { ResultBadge } from '@/components/common/badges';
import { Spinner } from '@/components/common/error-alert';
import { ExpandToggle } from '@/components/common/expand-toggle';
import { MonoId } from '@/components/common/mono-id';
import { StackedProgress } from '@/components/common/stacked-progress';
import { effectiveAssignee, groupBySection, PATH_SEP } from '@/features/runs/run-cases';
import { useT, type TFunction } from '@/lib/i18n';
import { routes } from '@/lib/routes';
import { useRunCases } from '@/services/runs';
import type { TopicPerson } from './topic-cells';

/** What an opened run says when it has no case to list. */
function noCasesText(person: TopicPerson, t: TFunction): string {
  if (person === null) return t('No cases');
  // The person is the tester of a run whose cases are all given to other people.
  return person === 'you'
    ? t('No case of this run is yours: they are all given to other people.')
    : t('No case of this run is theirs: they are all given to other people.');
}

/** Sections of a run with their progress, and the cases of a section (loaded when opened). */
export function RunSections({
  projectId,
  run,
  userId,
  person,
}: {
  projectId: number;
  run: TopicRunDTO;
  userId: number | null;
  person: TopicPerson;
}) {
  const t = useT();
  const query = useRunCases(projectId, run.id);
  const [open, setOpen] = useState<Set<string>>(new Set());
  if (query.isPending) {
    return (
      <div className="flex justify-center py-3">
        <Spinner />
      </div>
    );
  }
  if (query.isError)
    return <p className="py-2 text-sm text-destructive">{t('Could not load the cases.')}</p>;
  // A person's list shows their cases only (assigned to them, else the run's tester).
  const cases = (query.data ?? []).filter(
    (rc) => userId === null || effectiveAssignee(rc, { tester: run.tester }).user?.id === userId,
  );
  if (cases.length === 0) {
    const shown = query.data?.length ? person : null;
    return <p className="py-2 text-sm text-muted-foreground">{noCasesText(shown, t)}</p>;
  }
  const groups = groupBySection(cases);
  const toggle = (key: string) =>
    setOpen((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  return (
    <ul
      className="flex flex-col gap-1 py-2"
      aria-label={t('Sections of {code}', { code: run.code })}
    >
      {groups.map((g) => {
        const isOpen = open.has(g.key);
        return (
          <li key={g.key} className="rounded-md border bg-card">
            <div className="flex items-center gap-2 px-2 py-1.5">
              <ExpandToggle
                open={isOpen}
                onClick={() => toggle(g.key)}
                label={t(isOpen ? 'Hide cases of {path}' : 'Show cases of {path}', {
                  path: g.path.join(PATH_SEP) || t('no section'),
                })}
              />
              <span className="min-w-0 flex-1 truncate text-sm font-medium">
                {g.path.join(PATH_SEP) || t('No section')}
              </span>
              <div className="w-[220px] flex-none">
                <StackedProgress counts={g.counts} showSummary />
              </div>
            </div>
            {isOpen && (
              <ul className="divide-y border-t">
                {g.cases.map((rc) => (
                  <li key={rc.id} className="flex items-center gap-3 px-3 py-1.5 text-sm">
                    <MonoId>{rc.displayId}</MonoId>
                    <Link
                      href={routes.run(projectId, run.id, { case: rc.id })}
                      className="min-w-0 flex-1 truncate text-primary hover:underline"
                    >
                      {rc.title}
                    </Link>
                    <ResultBadge status={rc.status} size="sm" />
                  </li>
                ))}
              </ul>
            )}
          </li>
        );
      })}
    </ul>
  );
}
