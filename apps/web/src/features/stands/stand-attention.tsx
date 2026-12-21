'use client';

import type { StandIssueDTO, StandRequestDTO } from '@tmt/shared';
import { useState } from 'react';
import { SegmentedControl } from '@/components/common/list-controls';
import { QueryState } from '@/components/common/error-alert';
import { cn } from '@/lib/utils';
import { useStandIssues, useStandRequests } from '@/services/stands';
import { attentionCount, attentionGroups, type AttentionKind } from './stand-attention-model';
import { useStandsDates, useStandsT } from './stand-i18n';
import { describeRequest } from './stand-requests';

const PROBLEM_DOT = '#d32f2f';
const REQUEST_DOT = '#2552d9';

function Row({
  dot,
  title,
  sub,
  when,
  onClick,
}: {
  dot: string;
  title: string;
  sub: string;
  when: string;
  onClick: () => void;
}) {
  return (
    <div role="listitem" className="border-b last:border-b-0">
      <button
        type="button"
        onClick={onClick}
        className="flex min-h-14 w-full items-center gap-3 px-4 py-2.5 text-left outline-none hover:bg-muted/50 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
      >
        <span
          aria-hidden
          className="size-[9px] shrink-0 rounded-full"
          style={{ background: dot }}
        />
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-semibold">{title}</span>
          <span className="mt-0.5 block truncate text-xs text-muted-foreground" title={sub}>
            {sub}
          </span>
        </span>
        <span className="shrink-0 text-xs whitespace-nowrap text-muted-foreground">{when}</span>
      </button>
    </div>
  );
}

/**
 * "Needs attention" beside the stand board: the open problems first, then the open requests to
 * technicians, newest first. A problem opens its stand, a request opens the Requests tab on it.
 */
export function StandAttention({
  className,
  onOpenStand,
  onOpenRequest,
}: {
  className?: string;
  onOpenStand: (standId: number) => void;
  onOpenRequest: (request: StandRequestDTO) => void;
}) {
  const t = useStandsT();
  const fmt = useStandsDates();
  const [kind, setKind] = useState<AttentionKind>('all');
  const issues = useStandIssues({ status: 'open' });
  const requests = useStandRequests({ scope: 'all', status: 'open' });
  const groups = attentionGroups(issues.data ?? [], requests.data ?? [], kind);
  const loaded = issues.data !== undefined && requests.data !== undefined;
  const all = attentionGroups(issues.data ?? [], requests.data ?? [], 'all');

  return (
    <section
      aria-label={t('Needs attention')}
      className={cn('overflow-hidden rounded-xl border bg-card shadow-xs', className)}
    >
      <div className="flex flex-wrap items-center gap-2.5 border-b px-4 py-3.5">
        <h2 className="text-base font-semibold">{t('Needs attention')}</h2>
        {loaded && (
          <span className="text-[13px] text-muted-foreground">
            {t('{n} open', { n: attentionCount(all) })}
          </span>
        )}
        <span className="flex-1" />
        <SegmentedControl
          aria-label={t('Kind')}
          value={kind}
          onChange={setKind}
          options={[
            { value: 'all', label: t('All') },
            { value: 'problems', label: t('Problems') },
            { value: 'requests', label: t('Requests') },
          ]}
        />
      </div>
      <QueryState query={issues}>
        <QueryState query={requests}>
          {attentionCount(groups) === 0 ? (
            <p className="px-4 py-6 text-sm text-muted-foreground">
              {t('Nothing needs attention.')}
            </p>
          ) : (
            <>
              {groups.problems.length > 0 && (
                <Group name={t('Problems')} count={groups.problems.length}>
                  {groups.problems.map((i: StandIssueDTO) => (
                    <Row
                      key={`p${i.id}`}
                      dot={PROBLEM_DOT}
                      title={i.text}
                      sub={t('{stand} · from {name}', {
                        stand: i.standCode,
                        name: i.reportedBy.displayName,
                      })}
                      when={fmt.relative(i.createdAt)}
                      onClick={() => onOpenStand(i.standId)}
                    />
                  ))}
                </Group>
              )}
              {groups.requests.length > 0 && (
                <Group name={t('Technician requests')} count={groups.requests.length}>
                  {groups.requests.map((r) => (
                    <Row
                      key={`r${r.id}`}
                      dot={REQUEST_DOT}
                      title={describeRequest(r, t)}
                      sub={t('{stand} · from {name} · needed by {date}', {
                        stand: r.standCode ?? t('No stand'),
                        name: r.requestedBy.displayName,
                        date: fmt.date(r.requestedDate),
                      })}
                      when={fmt.relative(r.createdAt)}
                      onClick={() => onOpenRequest(r)}
                    />
                  ))}
                </Group>
              )}
            </>
          )}
        </QueryState>
      </QueryState>
    </section>
  );
}

function Group({
  name,
  count,
  children,
}: {
  name: string;
  count: number;
  children: React.ReactNode;
}) {
  return (
    <div>
      <h3 className="flex items-baseline gap-2 px-4 pt-3 pb-1.5 text-[13px] font-semibold text-foreground/80">
        {name}
        <span className="font-medium text-muted-foreground">{count}</span>
      </h3>
      <div role="list" aria-label={name}>
        {children}
      </div>
    </div>
  );
}
