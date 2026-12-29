'use client';

import Link from 'next/link';
import { DefectStatusBadge, SeverityLabel } from '@/components/common/badges';
import { ErrorAlert } from '@/components/common/error-alert';
import { MonoId } from '@/components/common/mono-id';
import { useT } from '@/lib/i18n';
import { routes } from '@/lib/routes';
import { useDefects } from '@/services/defects';

/** Defects linked to any result of this run: found-in build, where it was found, status. */
export function RunDefectsCard({ projectId, runId }: { projectId: number; runId: number }) {
  const t = useT();
  const query = useDefects(projectId, { runId });
  const items = query.data?.items ?? [];
  const total = query.data?.total ?? 0;

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <h2 className="font-semibold">{t('Defects of this run')}</h2>
        {query.data && (
          <span className="text-xs text-muted-foreground">
            {total === 0 ? t('None') : String(total)}
          </span>
        )}
      </div>
      <div>
        {query.isError ? (
          <ErrorAlert
            error={query.error}
            title={t('Defects could not be loaded')}
            onRetry={() => void query.refetch()}
          />
        ) : query.isPending ? (
          <p className="text-sm text-muted-foreground">{t('Loading defects…')}</p>
        ) : items.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            {t('No defect is linked to a result of this run.')}
          </p>
        ) : (
          <ul className="m-0 flex list-none flex-col gap-2 p-0">
            {items.map((d) => (
              <li
                key={d.id}
                className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-3 gap-y-0.5"
              >
                <Link
                  href={routes.defect(projectId, d.id)}
                  className="font-mono text-sm font-semibold text-primary hover:underline"
                >
                  {d.key}
                </Link>
                <span className="min-w-0 truncate text-sm" title={d.title}>
                  {d.title}
                </span>
                <span className="flex items-center gap-3 text-xs">
                  <SeverityLabel severity={d.severity} />
                  <DefectStatusBadge status={d.status} />
                </span>
                <span />
                <span className="col-span-2 flex flex-wrap items-center gap-x-3 text-xs text-muted-foreground">
                  {d.linkSummary && <MonoId>{d.linkSummary}</MonoId>}
                  {d.foundInBuild && (
                    <span>{t('Found in {build}', { build: d.foundInBuild.name })}</span>
                  )}
                </span>
              </li>
            ))}
          </ul>
        )}
        {total > items.length && (
          <p className="pt-2 text-xs text-muted-foreground">
            {t('{count} more in the Defects list.', { count: total - items.length })}{' '}
            <Link href={routes.defects(projectId)} className="text-primary hover:underline">
              {t('Open Defects')}
            </Link>
          </p>
        )}
      </div>
    </div>
  );
}
