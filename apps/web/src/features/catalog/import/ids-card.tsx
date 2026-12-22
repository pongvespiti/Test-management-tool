'use client';

import type { CatalogImportIdsDTO, CatalogImportPreviewDTO } from '@tmt/shared';
import { MonoId } from '@/components/common/mono-id';
import { useT } from '@/lib/i18n';
import { ClassSelect } from './class-select';
import { EMPTY_IDS_ANSWER, type IdsAnswer } from './import-answers';
import { chooseClass, classOfSize, idsAnswerOf, questionId } from './import-questions';
import { idsChangeOf, idsEntry, labelView } from './ids-view';
import { problemOf } from './problem-text';
import { QuestionCard } from './question-card';
import { SetChoice } from './set-choice';
import { SetLabelChoice } from './set-label-choice';
import type { CatalogImportWork } from './use-catalog-import';
import type { ImportSizes } from './use-import-sizes';

/** Models whose reference class has another ID than the file (picture 11, left). */
export function IdsCard({
  questions,
  work,
  preview,
  sizes,
}: {
  questions: readonly CatalogImportIdsDTO[];
  work: CatalogImportWork;
  preview: CatalogImportPreviewDTO;
  sizes: ImportSizes;
}) {
  const t = useT();
  return (
    <QuestionCard
      title={t('IDs to choose')}
      total={questions.length}
      open={questions.filter((q) => work.open.has(questionId('ids', q.code))).length}
    >
      <ul>
        {questions.map((q) => (
          <li key={q.code} aria-label={q.code} className="border-t py-4 first:border-t-0 last:pb-1">
            <IdsQuestion
              question={q}
              answer={idsAnswerOf(work.answers, q)}
              preview={preview}
              sizes={sizes}
              onChange={(next) => work.answer('ids', idsEntry(q, next))}
            />
          </li>
        ))}
      </ul>
    </QuestionCard>
  );
}

/** The class the IDs belong to, and what happens with its set. */
export function IdsQuestion({
  question: q,
  answer,
  preview,
  sizes,
  onChange,
}: {
  question: CatalogImportIdsDTO;
  answer: IdsAnswer | null;
  preview: CatalogImportPreviewDTO;
  sizes: ImportSizes;
  onChange: (next: IdsAnswer) => void;
}) {
  const t = useT();
  const { code } = q;
  const given = answer ?? { ...EMPTY_IDS_ANSWER, size: q.referenceSize };
  const leftOut = given.action === 'leave_out';
  const cls = classOfSize(q, given.size ?? q.referenceSize);
  const label = labelView(q, given, idsChangeOf(preview, code));
  const problem = problemOf(preview.problems, 'ids', code, t);
  const hasChoice = cls !== undefined && cls.actions.length > 1 && !leftOut;
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2 text-sm">
        <MonoId className="font-semibold">{code}</MonoId>
        <MonoId className="text-muted-foreground">{q.refNo}</MonoId>
        <span aria-hidden className="text-muted-foreground">
          {t('The IDs belong to')}
        </span>
        <ClassSelect
          aria-label={t('Class of {code}', { code })}
          className="w-48"
          question={q}
          sizes={sizes.options}
          size={given.size ?? q.referenceSize}
          leftOut={leftOut}
          onSize={(size) => onChange(chooseClass(q, given, size, sizes.isNew(size)))}
          onLeaveOut={
            q.required ? undefined : () => onChange({ ...EMPTY_IDS_ANSWER, action: 'leave_out' })
          }
        />
        {!hasChoice && !leftOut && cls?.actions[0] !== 'keep' && (
          <SetLabelChoice
            name={t('Label: {code}', { code })}
            value={label.label}
            fixed={label.fixed}
            onChange={(next) => {
              const size = given.size ?? q.referenceSize;
              if (size !== null)
                onChange({ ...chooseClass(q, given, size, given.addSize), label: next });
            }}
          />
        )}
      </div>
      {hasChoice ? (
        <SetChoice cls={cls} answer={given} label={label} problem={problem} onChange={onChange} />
      ) : (
        problem && (
          <p role="alert" className="text-sm text-destructive">
            {problem}
          </p>
        )
      )}
    </div>
  );
}
