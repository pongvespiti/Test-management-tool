'use client';

import type { CaseSetDTO } from '@tmt/shared';
import { Pencil, Trash2 } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';
import { CaseStatusBadge } from '@/components/common/badges';
import { confirmAction } from '@/components/common/confirm-host';
import { QueryState } from '@/components/common/error-alert';
import { MonoId } from '@/components/common/mono-id';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { translateNow, useT } from '@/lib/i18n';
import { notifyError, notifySuccess } from '@/lib/notify';
import { routes } from '@/lib/routes';
import { cn } from '@/lib/utils';
import { useProject } from '@/providers/project-provider';
import { useCaseSet, useChangeCaseSetCases, useDeleteCaseSet } from '@/services/case-sets';

/** One case set: its cases in library order, remove selected cases, rename, delete. */
export function CaseSetDetail({
  id,
  onEdit,
  onDeleted,
}: {
  id: number;
  onEdit: (s: CaseSetDTO) => void;
  onDeleted: () => void;
}) {
  const t = useT();
  const { projectId, can } = useProject();
  const query = useCaseSet(projectId, id);
  const change = useChangeCaseSetCases(projectId);
  const remove = useDeleteCaseSet(projectId);
  const [picked, setPicked] = useState<number[]>([]);
  const canWrite = can('writeLibrary');
  const data = query.data;

  const removePicked = async () => {
    try {
      await change.mutateAsync({ id, caseIds: picked, remove: true });
      notifySuccess(translateNow('{count} cases removed from the set.', { count: picked.length }));
      setPicked([]);
    } catch (err) {
      notifyError(err, 'Could not remove the cases');
    }
  };

  const confirmDelete = (s: CaseSetDTO) =>
    confirmAction({
      title: translateNow('Delete case set “{name}”?', { name: s.name }),
      message: 'The cases stay in the library and in existing runs.',
      confirmLabel: 'Delete',
      danger: true,
      onConfirm: async () => {
        try {
          await remove.mutateAsync(s.id);
          notifySuccess(translateNow('“{name}” deleted.', { name: s.name }));
          onDeleted();
        } catch (err) {
          notifyError(err, 'Could not delete the case set');
        }
      },
    });

  return (
    <QueryState query={query}>
      {data && (
        <div className="flex flex-col gap-4">
          <div className="flex items-start gap-3">
            <div className="min-w-0 flex-1">
              <h2 className="text-lg font-semibold">{data.name}</h2>
              <p className="text-sm text-muted-foreground">
                {data.suiteName} · {t('{count} cases', { count: data.caseCount })}
              </p>
              {data.description && <p className="mt-2 text-sm">{data.description}</p>}
            </div>
            {canWrite && (
              <div className="flex gap-2">
                <Button size="sm" variant="outline" onClick={() => onEdit(data)}>
                  <Pencil />
                  {t('Edit')}
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  className="text-destructive hover:text-destructive"
                  onClick={() => confirmDelete(data)}
                >
                  <Trash2 />
                  {t('Delete')}
                </Button>
              </div>
            )}
          </div>
          {canWrite && picked.length > 0 && (
            <div className="flex items-center justify-between rounded-md border bg-muted px-3 py-2">
              <span className="text-sm">{t('{count} selected', { count: picked.length })}</span>
              <Button size="sm" loading={change.isPending} onClick={() => void removePicked()}>
                {t('Remove from set')}
              </Button>
            </div>
          )}
          {data.cases.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              {t('No cases yet. In Test cases, select cases and choose Add to case set.')}
            </p>
          ) : (
            <ul className="m-0 flex list-none flex-col divide-y rounded-md border p-0">
              {data.cases.map((c) => (
                <li
                  key={c.id}
                  className={cn('flex items-center gap-3 px-3 py-2', c.deleted && 'opacity-60')}
                >
                  {canWrite && (
                    <Checkbox
                      aria-label={translateNow('Select {id}', { id: c.displayId })}
                      checked={picked.includes(c.id)}
                      onCheckedChange={(v) =>
                        setPicked((cur) =>
                          v === true ? [...cur, c.id] : cur.filter((x) => x !== c.id),
                        )
                      }
                    />
                  )}
                  <Link
                    href={routes.cases(projectId, { suite: c.suiteId, case: c.id })}
                    className="shrink-0 text-primary hover:underline"
                  >
                    <MonoId>{c.displayId}</MonoId>
                  </Link>
                  <span className="min-w-0 flex-1 truncate text-sm" title={c.title}>
                    {c.title}
                  </span>
                  {c.deleted ? (
                    <Badge variant="outline">{t('Deleted')}</Badge>
                  ) : (
                    <CaseStatusBadge status={c.status} />
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </QueryState>
  );
}
