'use client';

import type { CatalogImportPreviewDTO } from '@tmt/shared';
import { Check, CircleHelp, Minus } from 'lucide-react';
import { MonoId } from '@/components/common/mono-id';
import { StatusPill } from '@/components/common/status-pill';
import { Checkbox } from '@/components/ui/checkbox';
import { TableCell, TableRow } from '@/components/ui/table';
import { useT } from '@/lib/i18n';
import { CATALOG_ATTENTION_TONE } from '@/lib/status';
import { cn } from '@/lib/utils';
import type { AssignRow } from './assign-model';
import { ClassSelect } from './class-select';
import { EMPTY_IDS_ANSWER, type IdsAnswer } from './import-answers';
import { chooseClass, classOfSize } from './import-questions';
import { idsChangeOf, labelView } from './ids-view';
import { problemOf } from './problem-text';
import { SetChoice } from './set-choice';
import { SetLabelChoice } from './set-label-choice';
import type { ImportSizes } from './use-import-sizes';

const CELL = 'py-2 align-middle';
const COLUMNS = 9;

/** One model of the first import: its class and label, and below it the choice about its set. */
export function AssignRowView({
  row: { model, question: q },
  preview,
  answer,
  open,
  sizes,
  ticked,
  onTick,
  onChange,
}: {
  row: AssignRow;
  preview: CatalogImportPreviewDTO;
  answer: IdsAnswer | null;
  open: boolean;
  sizes: ImportSizes;
  ticked: boolean;
  onTick: (on: boolean) => void;
  onChange: (next: IdsAnswer) => void;
}) {
  const t = useT();
  const { code } = model;
  const leftOut = answer?.action === 'leave_out';
  /** The size is not in the list, and the person did not want it there ("Undo" of the warning). */
  const skipped = !!answer && answer.size !== null && !answer.addSize && sizes.isNew(answer.size);
  const cls = q && answer ? classOfSize(q, answer.size) : undefined;
  const needsSetChoice = cls !== undefined && cls.actions.length > 1 && !leftOut;
  const problem = problemOf(preview.problems, 'ids', code, t);
  const label = q && labelView(q, answer, idsChangeOf(preview, code));
  const labelled = !leftOut && !skipped && !needsSetChoice && answer?.action !== 'keep';
  const problemId = `import-problem-${code}`;
  return (
    <>
      <TableRow
        className={cn(ticked && 'bg-accent/40', needsSetChoice && 'border-b-0')}
        data-testid={`assign-${code}`}
      >
        <TableCell className={cn(CELL, 'w-12 pl-5')}>
          {q && (
            <Checkbox
              aria-label={t('Tick {code}', { code })}
              checked={ticked}
              onCheckedChange={(on) => onTick(on === true)}
            />
          )}
        </TableCell>
        <TableCell className={CELL}>
          <MonoId className="font-semibold">{code}</MonoId>{' '}
          <MonoId className="ml-1 text-muted-foreground">{model.refNo}</MonoId>
        </TableCell>
        <TableCell className={cn(CELL, 'text-sm')}>{model.markets.join(', ') || '—'}</TableCell>
        <TableCell className={cn(CELL, 'text-sm whitespace-nowrap')}>{model.gen || '—'}</TableCell>
        <TableCell className={CELL}>
          <FileId id={q ? model.ids.swIndoor : ''} />
        </TableCell>
        <TableCell className={CELL}>
          <FileId id={q ? model.ids.eepromIndoor : ''} />
        </TableCell>
        <TableCell className={CELL}>
          {q && (
            <ClassSelect
              aria-label={t('Class of {code}', { code })}
              aria-invalid={problem !== null}
              aria-describedby={problem ? problemId : undefined}
              className="w-36 min-[1400px]:w-44"
              question={q}
              sizes={sizes.options}
              size={answer?.size ?? null}
              leftOut={leftOut}
              onSize={(size) => onChange(chooseClass(q, answer, size, sizes.isNew(size)))}
              onLeaveOut={() => onChange({ ...EMPTY_IDS_ANSWER, action: 'leave_out' })}
            />
          )}
        </TableCell>
        <TableCell className={CELL}>
          {label && labelled && (
            <SetLabelChoice
              name={t('Label: {code}', { code })}
              value={label.label}
              fixed={label.fixed}
              onChange={(next) => onChange({ ...(answer ?? EMPTY_IDS_ANSWER), label: next })}
            />
          )}
        </TableCell>
        <TableCell className={cn(CELL, 'pr-5 text-sm whitespace-normal')}>
          {!q ? (
            <StatusLine icon={Minus} text={t('No IDs in the file')} />
          ) : open ? (
            <StatusPill
              tone={CATALOG_ATTENTION_TONE}
              leftSection={<CircleHelp aria-hidden className="size-3" />}
            >
              {t('Not chosen yet')}
            </StatusPill>
          ) : (
            <StatusLine
              icon={leftOut || skipped ? Minus : Check}
              text={leftOut || skipped ? t('IDs left out') : t('Class chosen')}
            />
          )}
          {problem && !needsSetChoice && (
            <p id={problemId} role="alert" className="mt-1 text-[13px] text-destructive">
              {problem}
            </p>
          )}
        </TableCell>
      </TableRow>
      {needsSetChoice && label && answer && (
        <TableRow className={ticked ? 'bg-accent/40' : undefined}>
          <TableCell />
          <TableCell colSpan={COLUMNS - 1} className="pt-0 pr-5 pb-4 whitespace-normal">
            <div className="max-w-3xl">
              <SetChoice
                cls={cls}
                answer={answer}
                label={label}
                problem={problem}
                onChange={onChange}
              />
            </div>
          </TableCell>
        </TableRow>
      )}
    </>
  );
}

function StatusLine({ icon: Icon, text }: { icon: typeof Check; text: string }) {
  return (
    <span className="flex items-center gap-2 whitespace-nowrap">
      <Icon aria-hidden className="size-4 flex-none text-muted-foreground" />
      {text}
    </span>
  );
}

/** An ID as the file has it; null = it could not be read. */
function FileId({ id }: { id: string | null }) {
  const t = useT();
  if (id) return <MonoId className="font-semibold">{id}</MonoId>;
  return (
    <span className="text-[13px] text-muted-foreground">
      {id === '' ? t('None|ids') : t('Not read')}
    </span>
  );
}
