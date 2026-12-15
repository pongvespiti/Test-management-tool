'use client';

import type { ReactNode } from 'react';

export interface ActivityStat {
  label: string;
  value: ReactNode;
  /** Small text under the value (e.g. hands-on / waiting / logged). */
  detail?: ReactNode;
}

/**
 * The period's numbers on one compact strip (board 2B: small label above a medium number) in
 * place of three big tiles.
 */
export function ActivityStats({ stats }: { stats: readonly ActivityStat[] }) {
  return (
    <dl className="flex flex-wrap gap-x-10 gap-y-3 rounded-lg border bg-card px-5 py-3">
      {stats.map((s) => (
        <div key={s.label} className="min-w-0">
          <dt className="text-xs text-muted-foreground">{s.label}</dt>
          <dd className="text-[22px] leading-7 font-semibold tracking-[-0.02em] tabular-nums">
            {s.value}
          </dd>
          {s.detail && <dd className="text-xs text-muted-foreground">{s.detail}</dd>}
        </div>
      ))}
    </dl>
  );
}
