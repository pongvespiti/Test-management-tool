'use client';

import Link from 'next/link';
import { useId } from 'react';
import { Button } from '@/components/ui/button';
import { formatDateTime } from '@/lib/format';
import { useT, type TFunction } from '@/lib/i18n';
import type { PlanChange } from './app-plan-changes';
import { appSupportWordText } from './app-support-texts';

const SHOWN = 3;
const LINK = 'h-auto p-0 text-primary';

/** "Moved earlier, 1.1.9 to 1.1.8" */
function changeTitle({ entry, words }: PlanChange, t: TFunction): string {
  const from = entry.before?.appVersion?.name;
  const to = entry.after?.appVersion?.name;
  const kind = appSupportWordText(words, to ?? '', t);
  if (words === 'planned_for' || !to) return kind;
  if (words === 'moved_earlier' || words === 'moved_later')
    return t('{kind}, {from} to {to}', { kind, from, to });
  return t('{kind}, {version}', { kind, version: to });
}

/** The last three changes of the plan of one model, and the way to all of them. */
export function EarlierChanges({
  changes,
  seeAll,
}: {
  changes: PlanChange[];
  /** A link to the list of all changes, or what moves to it on this page. */
  seeAll: { href: string } | { onClick: () => void };
}) {
  const t = useT();
  const titleId = useId();
  if (changes.length === 0) return null;
  const all = t('See all {n}', { n: changes.length });
  return (
    <section aria-labelledby={titleId} className="text-sm">
      <div className="flex items-baseline justify-between gap-4 border-b pb-2">
        <h3 id={titleId} className="font-semibold">
          {t('Earlier changes')}
        </h3>
        {'href' in seeAll ? (
          <Button asChild variant="link" className={LINK}>
            <Link href={seeAll.href}>{all}</Link>
          </Button>
        ) : (
          <Button variant="link" className={LINK} onClick={seeAll.onClick}>
            {all}
          </Button>
        )}
      </div>
      <ul className="divide-y">
        {changes.slice(0, SHOWN).map((change) => (
          <li key={change.entry.id} className="py-3 [overflow-wrap:anywhere]">
            <p className="font-semibold">{changeTitle(change, t)}</p>
            {change.entry.reason && <p>{change.entry.reason}</p>}
            <p className="text-muted-foreground">
              {t('{name}, {date}', {
                name: change.entry.user?.displayName ?? t('Unknown'),
                date: formatDateTime(change.entry.at),
              })}
            </p>
          </li>
        ))}
      </ul>
    </section>
  );
}
