'use client';

import type { CatalogImportPreviewDTO } from '@tmt/shared';
import { ErrorAlert } from '@/components/common/error-alert';
import { useModalTarget } from '@/hooks/use-modal-target';
import { useT } from '@/lib/i18n';
import { cn } from '@/lib/utils';
import { NOTICE_FOCUS } from '../focus-notice';
import { AssignCard } from './assign-card';
import { assignRows } from './assign-model';
import { ChangesCard } from './changes-card';
import { HeadersCard } from './headers-card';
import { IdsCard } from './ids-card';
import { IdsDialog } from './ids-dialog';
import { ImportNoticeAlert } from './import-notice';
import { questionId } from './import-questions';
import { MissingCard } from './missing-card';
import { SummaryCard } from './summary-card';
import type { CatalogImportWork } from './use-catalog-import';
import { useImportSizes } from './use-import-sizes';
import { WarningsCard } from './warnings-card';

/**
 * Step 2. Which questions there are depends on the file, not on whether it is the first import:
 * columns and models first, because their answers can change the questions about IDs.
 */
export function CheckStep({
  work,
  preview,
}: {
  work: CatalogImportWork;
  preview: CatalogImportPreviewDTO;
}) {
  const t = useT();
  const sizes = useImportSizes(work.answers);
  const dialog = useModalTarget<string>();
  const { notice, failure } = work;
  const rows = assignRows(preview);
  const toChoose = preview.ids.filter(
    (q) => q.referenceSize !== null && (q.required || work.open.has(questionId('ids', q.code))),
  );
  /** Of the newest preview: the answer is given to what it says. */
  const inDialog = preview.ids.find((q) => q.code === dialog.target);
  const others = preview.changes.filter((c) => c.kind !== 'ids' || !c.asked);
  const hasAsked = toChoose.length > 0 || others.length < preview.changes.length;
  return (
    // Disables every control while the import is being saved.
    <fieldset disabled={work.confirming} className="flex min-w-0 flex-col gap-5">
      <legend className="sr-only">{t('Check the import')}</legend>
      {notice && <ImportNoticeAlert key={notice.kind} notice={notice} />}
      {failure?.at === 'confirm' && (
        // Confirm was disabled while it was sent, so the focus goes to the answer.
        <div {...NOTICE_FOCUS} className="outline-none">
          <ErrorAlert title="Could not confirm the import" error={failure.error} />
        </div>
      )}
      {failure?.at === 'check' && (
        <ErrorAlert title="Could not check the file" error={failure.error} onRetry={work.retry} />
      )}
      {preview.headers.length > 0 && <HeadersCard work={work} preview={preview} />}
      {preview.missing.length > 0 && <MissingCard work={work} preview={preview} />}
      {rows.length > 0 && <AssignCard rows={rows} work={work} preview={preview} sizes={sizes} />}
      <div
        className={cn('grid items-start gap-5', toChoose.length > 0 && 'lg:grid-cols-[10fr_9fr]')}
      >
        {toChoose.length > 0 && (
          <IdsCard questions={toChoose} work={work} preview={preview} sizes={sizes} />
        )}
        <div className="flex min-w-0 flex-col gap-5">
          <SummaryCard stats={preview.stats} />
          <WarningsCard warnings={preview.warnings} work={work} />
        </div>
      </div>
      <ChangesCard
        title={t(hasAsked ? 'Other changes' : 'Changes')}
        empty={
          hasAsked || preview.problems.length > 0
            ? t('Nothing else changes.')
            : t('Nothing changes: TMT has everything this file says.')
        }
        changes={others}
        onChangeIds={({ code }) => dialog.open(code)}
      />
      {dialog.opened && inDialog && (
        <IdsDialog
          key={dialog.key}
          question={inDialog}
          work={work}
          preview={preview}
          sizes={sizes}
          onClose={dialog.close}
        />
      )}
    </fieldset>
  );
}
