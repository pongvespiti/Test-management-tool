'use client';

import type { RequirementVia } from '@tmt/shared';
import { ExternalLink, Link2, Pencil, Trash2 } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';
import { confirmDelete } from '@/components/common/confirm-host';
import { QueryState } from '@/components/common/error-alert';
import { MonoId } from '@/components/common/mono-id';
import { MultilineText } from '@/components/common/multiline-text';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { useModalTarget } from '@/hooks/use-modal-target';
import { translateNow, useT } from '@/lib/i18n';
import {
  useDeleteRequirement,
  useRequirement,
  useReviewRequirement,
} from '@/services/requirements';
import { formatRelative } from '@/lib/format';
import { notifyError, notifySuccess } from '@/lib/notify';
import { routes } from '@/lib/routes';
import { useProject } from '@/providers/project-provider';
import { FieldLabel } from '../runs/run-ui';
import { LinkCasesDialog } from './link-cases-dialog';
import { RequirementForm } from './requirement-form';
import { RequirementSourceBadge } from './requirement-badges';

export const VIA_LABELS: Record<RequirementVia, string> = {
  linked: 'Linked',
  refs: 'Cites the ID',
  both: 'Linked and cited',
};

/** One requirement: text, source, the cases that test it; edit, link cases, delete. */
export function RequirementDialog({
  requirementId,
  onClose,
}: {
  requirementId: number;
  onClose: () => void;
}) {
  const t = useT();
  const { projectId, can } = useProject();
  const [deleted, setDeleted] = useState(false);
  const query = useRequirement(projectId, deleted ? null : requirementId);
  const remove = useDeleteRequirement(projectId);
  const review = useReviewRequirement(projectId);
  const editor = useModalTarget<'edit'>();
  const linker = useModalTarget<'link'>();
  const r = query.data;
  const canWrite = can('writeRequirements');

  const confirmReview = async () => {
    if (!r) return;
    try {
      await review.mutateAsync(r.id);
      notifySuccess(translateNow('{key} marked as reviewed.', { key: r.key }));
    } catch (err) {
      notifyError(err, 'Could not mark the requirement as reviewed');
    }
  };

  const del = () =>
    r &&
    confirmDelete(
      `requirement ${r.key}`,
      async () => {
        try {
          setDeleted(true);
          await remove.mutateAsync(r.id);
          notifySuccess(translateNow('{key} deleted.', { key: r.key }));
          onClose();
        } catch (err) {
          setDeleted(false);
          notifyError(err, 'Could not delete the requirement');
        }
      },
      'Its links to cases are removed; the cases stay. Cases that cite the ID in their References still do.',
    );

  return (
    <>
      <Dialog open onOpenChange={(open) => !open && onClose()}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>{r ? `${r.key} · ${r.title}` : t('Requirement')}</DialogTitle>
            <DialogDescription className="sr-only">{t('Requirement details')}</DialogDescription>
          </DialogHeader>
          <QueryState query={query}>
            {r && (
              <div className="flex flex-col gap-4">
                {r.needsReview && (
                  <div
                    role="status"
                    className="flex flex-wrap items-center gap-3 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-900"
                  >
                    <span className="min-w-0 flex-1">
                      {t('The text changed')}{' '}
                      {r.textChangedAt ? formatRelative(r.textChangedAt) : ''}.
                      {r.cases.length > 0
                        ? ` Check that the ${r.cases.length} ${r.cases.length === 1 ? 'case' : 'cases'} below still test it.`
                        : ' No case tests it yet.'}
                    </span>
                    {canWrite && (
                      <Button
                        size="sm"
                        variant="outline"
                        loading={review.isPending}
                        onClick={() => void confirmReview()}
                      >
                        {t('Cases are still correct')}
                      </Button>
                    )}
                  </div>
                )}
                <div className="flex flex-wrap items-center gap-3 text-sm">
                  <RequirementSourceBadge source={r.source} />
                  {r.externalStatus && (
                    <span className="text-muted-foreground">
                      {t('Jira status: {externalStatus}', { externalStatus: r.externalStatus })}
                    </span>
                  )}
                  {r.syncedAt && (
                    <span className="text-muted-foreground">
                      {t('Read from Jira')} {formatRelative(r.syncedAt)}
                    </span>
                  )}
                  {r.externalUrl && (
                    <a
                      href={r.externalUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 text-primary hover:underline"
                    >
                      {t('Open in Jira')} <ExternalLink className="size-3.5" />
                    </a>
                  )}
                </div>
                <div className="flex flex-col gap-1">
                  <FieldLabel>{t('Description')}</FieldLabel>
                  <MultilineText value={r.description} empty={t('No description.')} />
                </div>
                <div className="flex flex-col gap-1">
                  <FieldLabel>{t('Source document')}</FieldLabel>
                  <p className="text-sm">{r.sourceRef ?? '—'}</p>
                </div>
                <div className="flex flex-col gap-2">
                  <FieldLabel>{t('Cases ({count})', { count: r.cases.length })}</FieldLabel>
                  {r.cases.length === 0 ? (
                    <p className="text-sm text-muted-foreground">
                      {t(
                        'No case tests this requirement yet. Link cases here, or write “{key}” in a case’s References.',
                        { key: r.key },
                      )}
                    </p>
                  ) : (
                    <ul
                      aria-label={t('Cases of {key}', { key: r.key })}
                      className="flex flex-col gap-1.5"
                    >
                      {r.cases.map((c) => (
                        <li key={c.id} className="flex flex-wrap items-center gap-3 text-sm">
                          <Link
                            href={routes.cases(projectId, { case: c.id })}
                            className="text-primary hover:underline"
                          >
                            <MonoId>{c.displayId}</MonoId>
                          </Link>
                          <span className="min-w-0 flex-1">{c.title}</span>
                          <span className="text-muted-foreground">{c.suite.name}</span>
                          <span className="text-xs text-muted-foreground">{VIA_LABELS[c.via]}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>
            )}
          </QueryState>
          {r && canWrite && (
            <DialogFooter className="sm:justify-between">
              <Button variant="outline" onClick={del} aria-label={t('Delete requirement')}>
                <Trash2 /> {t('Delete')}
              </Button>
              <div className="flex gap-2">
                <Button variant="outline" onClick={() => editor.open('edit')}>
                  <Pencil /> {t('Edit')}
                </Button>
                <Button onClick={() => linker.open('link')}>
                  <Link2 /> {t('Link cases')}
                </Button>
              </div>
            </DialogFooter>
          )}
        </DialogContent>
      </Dialog>
      {r && editor.opened && (
        <RequirementForm key={editor.key} requirement={r} onClose={editor.close} />
      )}
      {r && linker.opened && (
        <LinkCasesDialog key={linker.key} requirement={r} onClose={linker.close} />
      )}
    </>
  );
}
