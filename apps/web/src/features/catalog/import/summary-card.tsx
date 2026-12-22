'use client';

import type { CatalogImportStatsDTO, CatalogSpecValue } from '@tmt/shared';
import { Card } from '@/components/ui/card';
import { pluralize } from '@/lib/format';
import { useT, type TFunction } from '@/lib/i18n';
import { SPEC_VALUE_TEXTS } from '../spec-texts';

/** How the workbook writes each spec value; the one place where these marks are shown. */
export const FILE_MARKS: readonly { mark: string; value: CatalogSpecValue }[] = [
  { mark: 'O', value: 'read_write' },
  { mark: '△', value: 'read_only' },
  { mark: 'X', value: 'not_supported' },
  { mark: 'blank|mark', value: 'unknown' },
];

/** "1 added, 6 changed, 1 only a warning, 37 the same." */
export const statsText = (s: CatalogImportStatsDTO, t: TFunction): string =>
  t('{added} added, {changed} changed, {warned} only a warning, {same} the same.', {
    added: s.added,
    changed: s.changed,
    warned: s.warningOnly,
    same: s.same,
  });

/** What the file has compared with TMT, and what its marks mean. */
export function SummaryCard({ stats }: { stats: CatalogImportStatsDTO }) {
  const t = useT();
  return (
    <Card className="gap-2.5 px-5 py-4 text-sm">
      <p role="status">
        <b className="font-semibold">
          {t('{models} in the file:', { models: pluralize(stats.models, 'model') })}
        </b>{' '}
        {statsText(stats, t)}{' '}
        {stats.missing > 0 &&
          t(
            stats.missing === 1
              ? '{models} of TMT is not in this file.'
              : '{models} of TMT are not in this file.',
            { models: pluralize(stats.missing, 'model') },
          )}
      </p>
      <dl className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[13px]">
        <span className="font-semibold">{t('Marks in the file')}</span>
        {FILE_MARKS.map(({ mark, value }) => (
          <div key={value} className="flex items-center gap-1.5">
            <dt className="rounded bg-muted px-2 py-0.5 font-semibold">{t(mark)}</dt>
            <dd className="text-muted-foreground">{t(SPEC_VALUE_TEXTS[value].label)}</dd>
          </div>
        ))}
      </dl>
    </Card>
  );
}
