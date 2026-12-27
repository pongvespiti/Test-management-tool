'use client';

import type { CatalogEntityType } from '@tmt/shared';
import { QueryState } from '@/components/common/error-alert';
import { formatDateTime } from '@/lib/format';
import { useT } from '@/lib/i18n';
import { useCatalogHistory } from '@/services/catalog';
import { cn } from '@/lib/utils';
import { functionNames, historySentence, importSource } from './catalog-history-model';

/** Changes of one of the shared lists, newest first, beside it in Manage lists. */
export function ListHistory({
  entityType,
  functions,
  className,
}: {
  entityType: Extract<CatalogEntityType, 'size' | 'function' | 'app_version'>;
  /** Names for the rows that hold only what changed. */
  functions?: readonly { id: number; name: string }[];
  className?: string;
}) {
  const t = useT();
  const query = useCatalogHistory({ entityType });
  const names = functionNames(query.data ?? [], functions);
  const title = `catalog-${entityType}-history`;
  return (
    <section
      aria-labelledby={title}
      className={cn('flex flex-col gap-3 md:border-l md:pl-6', className)}
    >
      <h3 id={title} className="text-sm font-semibold">
        {t('History of this list')}
      </h3>
      <QueryState query={query}>
        {query.data?.length === 0 ? (
          <p className="text-[13px] text-muted-foreground">{t('No changes yet')}</p>
        ) : (
          <ul className="max-h-80 divide-y overflow-y-auto text-[13px]" tabIndex={0}>
            {query.data?.map((entry) => (
              <li key={entry.id} className="py-2.5 first:pt-0">
                <span className="block font-medium [overflow-wrap:anywhere]">
                  {historySentence(entry, t, names)}
                </span>
                {/* The reason of an edit of a version is shown nowhere else. */}
                {entry.entityType === 'app_version' && entry.reason && (
                  <span className="block [overflow-wrap:anywhere]">{entry.reason}</span>
                )}
                <span className="block text-muted-foreground">
                  {entry.user?.displayName ?? t('Unknown')}
                </span>
                <span className="block text-muted-foreground">{formatDateTime(entry.at)}</span>
                {entry.source === 'workbook' && (
                  <span className="block text-muted-foreground [overflow-wrap:anywhere]">
                    {importSource(entry, t)}
                  </span>
                )}
              </li>
            ))}
          </ul>
        )}
      </QueryState>
    </section>
  );
}
