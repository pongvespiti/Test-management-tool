'use client';

import type { CatalogServerFeatureRefDTO, ServerFeatureCounts } from '@tmt/shared';
import { CircleDashed, Server } from 'lucide-react';
import { useT } from '@/lib/i18n';
import { cn } from '@/lib/utils';
import { notRecordedText } from './server-texts';

const NOTHING = 'text-[13px] text-muted-foreground';

/** The column Server features of AC models: "2 of 4 on", a line for each place that is not empty. */
export function ServerCountsCell({
  counts,
  features,
}: {
  /** Null = no class in use. */
  counts: ServerFeatureCounts | null;
  features: readonly CatalogServerFeatureRefDTO[];
}) {
  const t = useT();
  if (!counts) return <span className={NOTHING}>{t('No classes yet')}</span>;
  const { total, on, onInPart, willBeOn, off, notRecorded } = counts;
  if (notRecorded.length === total)
    return (
      <span className={cn(NOTHING, 'flex items-center gap-1.5')}>
        <CircleDashed aria-hidden className="size-3.5 flex-none" />
        {notRecordedText(t)}
      </span>
    );
  const names = (ids: readonly number[]) =>
    features
      .filter((f) => ids.includes(f.id))
      .map(({ id, name }) =>
        onInPart.includes(id) ? t('{name}, for a part of the classes or markets', { name }) : name,
      )
      .join('; ');
  const lines = [
    { text: t('{n} of {total} on|server', { n: on.length, total }), ids: on, light: false },
    ...willBeOn.map(({ version, featureIds }) => ({
      text: t('{n} of {total} from {version}|server', {
        n: featureIds.length,
        total,
        version: version.name,
      }),
      ids: featureIds,
      light: false,
    })),
    { text: t('{n} of {total} off|server', { n: off.length, total }), ids: off, light: false },
    { text: t('others not recorded'), ids: notRecorded, light: true },
  ].filter(({ ids }) => ids.length > 0);
  return (
    <div className="flex gap-1.5 text-[13px] leading-[18px]">
      <Server aria-hidden className="mt-0.5 size-3.5 flex-none text-muted-foreground" />
      <ul>
        {lines.map(({ text, ids, light }) => (
          <li key={text} className={cn('whitespace-nowrap', light && 'text-muted-foreground')}>
            {text}
            <span className="sr-only">: {names(ids)}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
