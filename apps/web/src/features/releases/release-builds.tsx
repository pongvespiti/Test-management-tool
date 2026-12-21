'use client';

import type { BuildDTO } from '@tmt/shared';
import { Plus } from 'lucide-react';
import { RowMenu } from '@/components/common/row-menu';
import { Button } from '@/components/ui/button';
import { formatDate, pluralize } from '@/lib/format';
import { useT } from '@/lib/i18n';

/** Builds of one release, folded open under its row on the releases page. */
export function ReleaseBuilds({
  releaseName,
  builds,
  canManage,
  onAdd,
  onEdit,
  onDelete,
}: {
  releaseName: string;
  builds: BuildDTO[];
  canManage: boolean;
  onAdd: () => void;
  onEdit: (build: BuildDTO) => void;
  onDelete: (build: BuildDTO) => void;
}) {
  const t = useT();
  return (
    <section
      aria-label={t('Builds of {releaseName}', { releaseName })}
      className="flex flex-col gap-1.5"
    >
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
          {t('Builds ({count})', { count: builds.length })}
        </h3>
        {canManage && (
          <Button
            size="sm"
            variant="outline"
            className="h-7"
            onClick={onAdd}
            aria-label={t('Add build to {releaseName}', { releaseName })}
          >
            <Plus />
            {t('Add build')}
          </Button>
        )}
      </div>
      {builds.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          {t('No builds yet. Add the application builds you test, e.g. 1.1.7(1.0.0).')}
        </p>
      ) : (
        <ul className="divide-y">
          {builds.map((b) => (
            <li key={b.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 py-1.5">
              <span className="min-w-[140px] font-mono text-sm font-semibold">{b.name}</span>
              <span className="w-[100px] text-xs text-muted-foreground">
                {formatDate(b.builtDate)}
              </span>
              <span className="min-w-0 flex-1 truncate text-sm">{b.notes}</span>
              <span className="text-xs text-muted-foreground">
                {pluralize(b.runCount, 'run')} · {pluralize(b.defectCount, 'defect')}
              </span>
              <span className="w-8">
                <RowMenu
                  name={`build ${b.name}`}
                  items={[
                    { label: 'Edit', onSelect: () => onEdit(b), visible: canManage },
                    {
                      label: 'Delete',
                      onSelect: () => onDelete(b),
                      destructive: true,
                      visible: canManage,
                    },
                  ]}
                />
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
