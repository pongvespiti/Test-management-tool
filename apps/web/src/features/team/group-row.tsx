'use client';

import type { TeamGroupDTO } from '@tmt/shared';
import type { ReactNode } from 'react';
import { CutText } from '@/components/common/cut-text';
import { ExpandToggle } from '@/components/common/expand-toggle';
import { StatusPill } from '@/components/common/status-pill';
import { TopicStatePill } from '@/features/topics/topic-state';
import { formatNumber, pluralize } from '@/lib/format';
import { useT } from '@/lib/i18n';
import { ORANGE, RED } from '@/lib/status';
import { cn } from '@/lib/utils';
import { Tested } from './run-row';
import { STATE_CELL, TEAM_GRID, TOUCH_SQUARE } from './team-grid';
import type { TickScope } from './picks';
import { ScopeBox } from './tick-box';

/**
 * A topic or sub topic row. The numbers are those of the whole group in the release shown,
 * whatever the filters are; a narrowed list adds how many runs of the group match.
 */
export function GroupRow({
  level,
  name,
  extra,
  group,
  narrowed,
  open,
  onToggle,
  scope,
}: {
  level: 'topic' | 'suite';
  /** What its box ticks. */
  scope: TickScope;
  name: string;
  /** After the name (the suite's prefix). */
  extra?: ReactNode;
  group: TeamGroupDTO;
  narrowed: boolean;
  open: boolean;
  onToggle: () => void;
}) {
  const t = useT();
  const Heading = level === 'topic' ? 'h3' : 'h4';
  const toggle =
    level === 'topic'
      ? open
        ? 'Hide suites of {topic}'
        : 'Show suites of {topic}'
      : open
        ? 'Hide runs of {topic}'
        : 'Show runs of {topic}';
  return (
    <div
      role="row"
      aria-level={level === 'topic' ? 1 : 2}
      aria-expanded={open}
      data-row
      className={cn(
        TEAM_GRID,
        'border-t outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset',
        level === 'topic' ? 'bg-secondary' : 'bg-muted',
      )}
    >
      <div
        role="gridcell"
        className={cn(
          'flex w-full min-w-0 items-start gap-1 @xl:w-auto @xl:row-span-2 @3xl:row-span-1',
          level === 'suite' && 'pl-4',
        )}
      >
        <ScopeBox scope={scope} label={t('Tick the runs of {name}', { name })} />
        <ExpandToggle
          data-fold
          open={open}
          onClick={onToggle}
          label={t(toggle, { topic: name })}
          className={cn('size-5', TOUCH_SQUARE)}
        />
        <div className="min-w-0 flex-1">
          <Heading className="flex min-w-0 items-baseline gap-1.5 text-[13px] font-semibold">
            <CutText text={name} />
            {extra}
          </Heading>
          <p className="text-[12px] text-muted-foreground">
            {[
              pluralize(group.runs, 'run'),
              t('{count} done', { count: formatNumber(group.done) }),
              narrowed && t('{count} shown', { count: formatNumber(group.matching) }),
            ]
              .filter(Boolean)
              .join(' · ')}
          </p>
        </div>
      </div>
      <span role="gridcell" className="flex">
        {group.noTester > 0 && (
          <StatusPill tone={ORANGE}>
            {t('No tester {count}', { count: formatNumber(group.noTester) })}
          </StatusPill>
        )}
      </span>
      <span role="gridcell" className="flex">
        {group.overdue > 0 && (
          <StatusPill tone={RED}>
            {t('{count} overdue', { count: formatNumber(group.overdue) })}
          </StatusPill>
        )}
      </span>
      <span role="gridcell">
        <Tested counts={group.counts} total={group.total} />
      </span>
      <span role="gridcell" className={STATE_CELL}>
        <TopicStatePill state={group.state} />
      </span>
    </div>
  );
}
