'use client';

import { Bug, ChevronDown, ChevronRight } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';
import { DefectStatusBadge, SeverityLabel } from '@/components/common/badges';
import { ErrorAlert } from '@/components/common/error-alert';
import { MonoId } from '@/components/common/mono-id';
import { Card } from '@/components/ui/card';
import { useT } from '@/lib/i18n';
import { routes } from '@/lib/routes';
import { storageGet, storageSet } from '@/lib/storage';
import { useDefects } from '@/services/defects';

const OPEN_KEY = 'tmt:run-defects-open';

/** Defects linked to any result of this run: found-in build, where it was found, status. */
export function RunDefectsCard({ projectId, runId }: { projectId: number; runId: number }) {
  const t = useT();
  const [open, setOpen] = useState(() => storageGet(OPEN_KEY) === '1');
  const query = useDefects(projectId, { runId });
  const items = query.data?.items ?? [];
  const total = query.data?.total ?? 0;

  const toggle = () => {
    const next = !open;
    setOpen(next);
    storageSet(OPEN_KEY, next ? '1' : null);
  };

  return (
    <Card className="mb-4 gap-0 px-5 py-3">
      <button
        type="button"
        onClick={toggle}
        aria-expanded={open}
        aria-controls="run-defects"
        className="flex w-full min-w-0 items-center gap-2 rounded-sm text-left focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none"
      >
        {open ? (
          <ChevronDown className="size-4 shrink-0" aria-hidden />
        ) : (
          <ChevronRight className="size-4 shrink-0" aria-hidden />
        )}
        <Bug className="size-4 shrink-0 text-muted-foreground" aria-hidden />
        <span className="shrink-0 text-sm font-semibold">{t('Defects of this run')}</span>
        {query.data && (
          <span className="shrink-0 text-xs text-muted-foreground">
            {total === 0 ? t('None') : String(total)}
          </span>
        )}
      </button>
      {open && (
        <div id="run-defects" className="pt-3">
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
      )}
    </Card>
  );
}
