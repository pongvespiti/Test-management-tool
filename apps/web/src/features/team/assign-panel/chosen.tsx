'use client';

import { formatMinutes } from '@tmt/shared';
import { ClearButton } from '@/components/common/clear-button';
import { CutText } from '@/components/common/cut-text';
import { formatNumber } from '@/lib/format';
import { useT } from '@/lib/i18n';
import type { TeamPick } from '../picks';
import { summarize } from '../preview';

/** What is ticked: how much, where from, what is late and what stays with others. */
export function Summary({ picks }: { picks: readonly TeamPick[] }) {
  const t = useT();
  const sum = summarize(picks);
  const time = formatMinutes(sum.minutes);
  const from = [
    ...(sum.noTester ? [t('{count} without a tester', { count: formatNumber(sum.noTester) })] : []),
    ...(sum.givers.length > 3
      ? [
          t('{count} taken from {people} people', {
            count: formatNumber(picks.length - sum.noTester),
            people: formatNumber(sum.givers.length),
          }),
        ]
      : sum.givers.map((g) =>
          t('{count} from {name}', {
            count: formatNumber(g.count),
            name: g.user.displayName,
          }),
        )),
  ].join(' · ');
  return (
    <div className="flex flex-col gap-1">
      <p>
        {t('{count} cases left', { count: formatNumber(sum.cases) })}
        {time && ` · ${sum.about ? t('about {time}', { time }) : time}`}
      </p>
      <p
        className="text-muted-foreground"
        title={sum.givers.map((g) => `${g.user.displayName}: ${g.count}`).join(', ') || undefined}
      >
        {from}
      </p>
      {sum.overdue > 0 && (
        <p className="font-medium text-destructive">
          {t('{count} overdue runs go along and stay overdue', {
            count: formatNumber(sum.overdue),
          })}
        </p>
      )}
      {sum.staying.map((s) => (
        <p key={s.user.id} className="text-muted-foreground">
          {t('{count} cases stay with {name}', {
            count: formatNumber(s.count),
            name: s.user.displayName,
          })}
        </p>
      ))}
    </div>
  );
}

export function ChosenRuns({
  picks,
  onRemove,
}: {
  picks: readonly TeamPick[];
  onRemove: (id: number) => void;
}) {
  const t = useT();
  return (
    <ul
      aria-label={t('Chosen runs')}
      className="max-h-48 divide-y overflow-y-auto rounded-lg border bg-card"
    >
      {picks.map((p) => (
        <li key={p.id} className="flex items-center gap-2 px-2.5 py-1.5">
          <span className="min-w-0 flex-1">
            <b className="font-mono text-[12px]">{p.code}</b>
            <CutText
              text={`${p.planDocNo} · ${p.topic}`}
              className="text-[12px] text-muted-foreground"
            />
          </span>
          <ClearButton
            label={t('Remove {code} of {doc}', { code: p.code, doc: p.planDocNo })}
            onClick={() => onRemove(p.id)}
          />
        </li>
      ))}
    </ul>
  );
}
