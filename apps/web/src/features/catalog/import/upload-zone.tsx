'use client';

import { FileSpreadsheet, FileUp } from 'lucide-react';
import { useRef, useState } from 'react';
import { useDropzone, type FileRejection } from 'react-dropzone';
import { ErrorAlert } from '@/components/common/error-alert';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { formatBytes, pluralize } from '@/lib/format';
import { translateNow, useT } from '@/lib/i18n';
import { cn } from '@/lib/utils';
import { useOptions } from '@/services/options';
import { isImportEmpty, noModelsDetails } from '../catalog-errors';
import { NOTICE_FOCUS } from '../focus-notice';
import { countAnswers } from './import-answers';
import type { CatalogImportWork } from './use-catalog-import';

const XLSX = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

function rejectionText([first]: readonly FileRejection[], maxBytes: number): string {
  const { name = '' } = first?.file ?? {};
  const codes = first?.errors.map((e) => e.code) ?? [];
  if (codes.includes('too-many-files')) return translateNow('Drop one file at a time.');
  if (codes.includes('file-too-large'))
    return translateNow('{name} is larger than {size}.', { name, size: formatBytes(maxBytes) });
  return translateNow('{name} is not an .xlsx file. Open it in Excel and save it as .xlsx.', {
    name,
  });
}

/** Step 1: drop or choose the workbook (picture 11c, below). */
export function UploadZone({ work }: { work: CatalogImportWork }) {
  const t = useT();
  const maxBytes = useOptions().data?.limits.maxUploadBytes;
  const [rejected, setRejected] = useState<string | null>(null);
  const chooseButton = useRef<HTMLButtonElement>(null);
  const busy = work.checking;
  const { getRootProps, getInputProps, isDragActive, open } = useDropzone({
    onDrop: ([file], rejections) => {
      if (rejections.length > 0) return setRejected(rejectionText(rejections, maxBytes ?? 0));
      setRejected(null);
      if (file) work.choose(file);
    },
    accept: { [XLSX]: ['.xlsx'] },
    maxSize: maxBytes,
    multiple: false,
    disabled: busy || maxBytes === undefined,
    // The button is the one control; the frame only takes a dropped file.
    noClick: true,
    noKeyboard: true,
  });
  return (
    <div className="flex flex-col gap-4">
      {work.keptDraft && (
        <Alert>
          <FileSpreadsheet />
          <AlertTitle>
            {t('Your choices for {file} are still here', { file: work.keptDraft.fileName })}
          </AlertTitle>
          <AlertDescription>
            <p>
              {t(
                '{choices} kept in this browser. Choose the file again to go on: TMT keeps no file before you confirm.',
                { choices: pluralize(countAnswers(work.keptDraft.answers), 'choice') },
              )}
            </p>
            <Button
              size="sm"
              variant="outline"
              onClick={() => {
                work.discard();
                // This box goes away with its button.
                chooseButton.current?.focus();
              }}
            >
              {t('Start without them')}
            </Button>
          </AlertDescription>
        </Alert>
      )}
      <div
        {...getRootProps({
          className: cn(
            'flex flex-wrap items-center gap-x-6 gap-y-4 rounded-2xl border border-dashed border-input bg-card px-8 py-10',
            isDragActive && 'border-primary bg-accent',
          ),
        })}
      >
        <input {...getInputProps({ 'aria-label': t('Workbook to import') })} />
        <FileSpreadsheet aria-hidden className="size-9 text-muted-foreground" strokeWidth={1.5} />
        <div className="min-w-0 flex-1">
          <p className="font-semibold">{t('Drop the .xlsx file here')}</p>
          <p className="text-sm text-muted-foreground">
            {t('You check every change before anything is saved.')}
          </p>
        </div>
        <Button
          ref={chooseButton}
          variant="outline"
          loading={busy}
          disabled={maxBytes === undefined}
          onClick={open}
        >
          <FileUp /> {t('Choose file')}
        </Button>
      </div>
      <p role="status" className="text-sm text-muted-foreground empty:hidden">
        {busy && t('Reading the workbook…')}
      </p>
      {rejected && (
        <p role="alert" className="text-sm text-destructive">
          {rejected}
        </p>
      )}
      {!busy && work.failure && <UploadFailure error={work.failure.error} />}
    </div>
  );
}

function UploadFailure({ error }: { error: unknown }) {
  const t = useT();
  const noModels = noModelsDetails(error);
  if (isImportEmpty(error))
    return (
      <Alert variant="destructive" {...NOTICE_FOCUS} className="outline-none">
        <FileSpreadsheet />
        <AlertTitle>{t('No model in the file')}</AlertTitle>
        <AlertDescription>
          {t('The sheet has a column for the model code, but no code in it. Nothing was changed.')}
        </AlertDescription>
      </Alert>
    );
  if (!noModels)
    return (
      <div {...NOTICE_FOCUS} className="outline-none">
        <ErrorAlert title="Could not read the file" error={error} />
      </div>
    );
  const { sheet = '', headers = [] } = noModels;
  return (
    <Alert variant="destructive" {...NOTICE_FOCUS} className="outline-none">
      <FileSpreadsheet />
      <AlertTitle>{t('No model code column found')}</AlertTitle>
      <AlertDescription>
        <p>
          {t('Sheet “{sheet}” has no column for the model code. Check that it is the right file.', {
            sheet,
          })}
        </p>
        {headers.length > 0 && (
          <p className="[overflow-wrap:anywhere]">
            {t('Headers in the file: {headers}', { headers: headers.join(', ') })}
          </p>
        )}
      </AlertDescription>
    </Alert>
  );
}
