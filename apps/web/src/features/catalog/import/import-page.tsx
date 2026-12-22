'use client';

import { Check, FileUp, Lock } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { confirmAction } from '@/components/common/confirm-host';
import { EmptyState } from '@/components/common/empty-state';
import { PageHeader } from '@/components/common/page-header';
import { Button } from '@/components/ui/button';
import { WizardStepper } from '@/features/import/wizard-stepper';
import { pluralize } from '@/lib/format';
import { translateNow, useT } from '@/lib/i18n';
import { routes } from '@/lib/routes';
import { ManageListsDialog, type CatalogListTab } from '../manage-lists-dialog';
import { useCanEditCatalog } from '../use-catalog-rights';
import { CheckStep } from './check-step';
import { ImportResult } from './import-result';
import { UploadZone } from './upload-zone';
import { useCatalogImport, type CatalogImportWork } from './use-catalog-import';

const CRUMBS = [{ label: 'AC models', href: routes.catalog }, { label: 'Import from Excel' }];
const STEPS = { upload: 0, check: 1, done: 2 } as const;

/** Route `/catalog/import`: Upload, Check, Done. */
export function CatalogImportPage() {
  return useCanEditCatalog() ? <ImportWizard /> : <NoAccess />;
}

function NoAccess() {
  const t = useT();
  return (
    <>
      <PageHeader title="Import from Excel" breadcrumbs={CRUMBS} />
      <EmptyState
        icon={<Lock className="size-6" strokeWidth={1.6} />}
        title={t('Only leads and managers can import')}
        description={t('You can read what earlier imports changed.')}
        action={
          <Button asChild variant="outline">
            <Link href={routes.catalogImports()}>{t('Past imports')}</Link>
          </Button>
        }
      />
    </>
  );
}

function ImportWizard() {
  const t = useT();
  const work = useCatalogImport();
  const [listTab, setListTab] = useState<CatalogListTab | null>(null);
  const { preview, done } = work;
  const step = done ? 'done' : preview ? 'check' : 'upload';

  // The button that led to this step is gone. A notice of the step takes the focus itself.
  useEffect(() => {
    if (document.activeElement === document.body)
      document.querySelector('main')?.focus({ preventScroll: true });
  }, [step]);

  const asksClasses = preview?.ids.some((q) => q.referenceSize === null) ?? false;
  return (
    <>
      <PageHeader
        title="Import from Excel"
        help="catalog-import"
        breadcrumbs={CRUMBS}
        subtitle={
          step === 'check' && asksClasses
            ? t(
                'The file does not say which class its IDs belong to. Choose one class for each model.',
              )
            : undefined
        }
        actions={<Actions work={work} step={step} />}
      />
      <div className="mb-5 flex flex-wrap items-center gap-x-10 gap-y-3">
        <div className="min-w-0 flex-1 lg:max-w-4xl">
          <WizardStepper
            label={t('Steps of the import')}
            active={STEPS[step]}
            onSelect={work.chooseAnother}
            steps={[
              { label: t('Upload'), description: done?.fileName ?? preview?.fileName },
              {
                label: t('Check|step'),
                description: done
                  ? t('{choices} made', {
                      choices: pluralize(done.choiceCount, 'choice'),
                    })
                  : t('Nothing is saved yet'),
              },
              { label: t('Done|step'), description: t('See what was imported') },
            ]}
          />
        </div>
        {step === 'check' && (
          <Button
            variant="outline"
            className="ml-auto"
            disabled={work.confirming}
            onClick={work.chooseAnother}
          >
            <FileUp /> {t('Choose another file')}
          </Button>
        )}
      </div>
      {step === 'upload' && <UploadZone work={work} />}
      {step === 'check' && preview && <CheckStep work={work} preview={preview} />}
      {done && <ImportResult result={done} onOpenLists={setListTab} />}
      {listTab && <ManageListsDialog tab={listTab} onClose={() => setListTab(null)} />}
    </>
  );
}

function Actions({ work, step }: { work: CatalogImportWork; step: keyof typeof STEPS }) {
  const t = useT();
  const router = useRouter();
  if (step === 'done')
    return (
      <>
        <Button variant="outline" onClick={work.chooseAnother}>
          <FileUp /> {t('Import another file')}
        </Button>
        <Button asChild>
          <Link href={routes.catalog}>{t('Go to AC models')}</Link>
        </Button>
      </>
    );
  if (step === 'upload')
    return (
      <Button asChild variant="outline">
        <Link href={routes.catalogImports()}>{t('Past imports')}</Link>
      </Button>
    );
  const leave = () => {
    work.discard();
    router.push(routes.catalog);
  };
  const cancel = () => {
    if (work.choiceCount === 0) return leave();
    confirmAction({
      title: translateNow('Cancel the import?'),
      message: translateNow('{choices} will be forgotten. Nothing was saved.', {
        choices: pluralize(work.choiceCount, 'choice'),
      }),
      confirmLabel: translateNow('Cancel the import'),
      cancelLabel: translateNow('Go on'),
      danger: true,
      onConfirm: leave,
    });
  };
  return (
    <>
      <ConfirmState work={work} />
      <Button variant="outline" disabled={work.confirming} onClick={cancel}>
        {t('Cancel')}
      </Button>
      <Button
        disabled={!work.canConfirm}
        loading={work.confirming}
        aria-describedby={CONFIRM_STATE_ID}
        onClick={work.confirm}
      >
        <Check /> {t('Confirm import')}
      </Button>
    </>
  );
}

const CONFIRM_STATE_ID = 'catalog-import-state';

/** Why Confirm waits: "25 of 31 chosen, 6 still open". */
function ConfirmState({ work }: { work: CatalogImportWork }) {
  const t = useT();
  const open = work.open.size;
  // An answer with a problem can belong to a question that needs none.
  const total = new Set([...work.asked, ...work.open]).size;
  const text =
    open > 0
      ? t('{done} of {total} chosen, {open} still open', { done: total - open, total, open })
      : work.current
        ? ''
        : t('Checking…');
  return (
    <span id={CONFIRM_STATE_ID} role="status" className="text-sm font-medium empty:absolute">
      {text}
    </span>
  );
}
