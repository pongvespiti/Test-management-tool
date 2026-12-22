'use client';

import type {
  CatalogFunctionDTO,
  CatalogImportHeaderDTO,
  CatalogImportPreviewDTO,
} from '@tmt/shared';
import { useState } from 'react';
import { ComboboxSelect } from '@/components/common/combobox-select';
import { SegmentedControl } from '@/components/common/list-controls';
import { Button } from '@/components/ui/button';
import { pluralize } from '@/lib/format';
import { useT } from '@/lib/i18n';
import { useCatalogFunctions } from '@/services/catalog-functions';
import type { HeaderAnswer } from './import-answers';
import { headerAnswerOf, headerSeen, questionId } from './import-questions';
import { problemOf } from './problem-text';
import { QuestionCard, QuestionRow } from './question-card';
import type { CatalogImportWork } from './use-catalog-import';

type Action = HeaderAnswer['action'];
export const HEADER_ACTIONS: readonly { value: Action; label: string }[] = [
  { value: 'add', label: 'Add|function' },
  { value: 'same_as', label: 'Same as' },
  { value: 'ignore', label: 'Ignore' },
];

/** A first import can have dozens of columns: so many are shown at first. */
const SHOWN_AT_FIRST = 6;

const answerFor = (action: Action): HeaderAnswer =>
  action === 'same_as' ? { action, functionId: null } : { action };

/** Function columns of the file that TMT does not know: a new function, one it has, or not read. */
export function HeadersCard({
  work,
  preview,
}: {
  work: CatalogImportWork;
  preview: CatalogImportPreviewDTO;
}) {
  const t = useT();
  const [all, setAll] = useState(false);
  const functions = useCatalogFunctions().data ?? [];
  const { headers, functionIdsInFile, problems } = preview;
  const answers = headers.map((q) => headerAnswerOf(work.answers, q));
  /** Functions another column stands for. */
  const takenBut = (own: HeaderAnswer | null) =>
    new Set([
      ...functionIdsInFile,
      ...answers.flatMap((a) =>
        a !== own && a?.action === 'same_as' && a.functionId !== null ? [a.functionId] : [],
      ),
    ]);
  /** Only a preselected answer that nobody touched is folded away, never an open question. */
  const folds = (q: CatalogImportHeaderDTO, i: number) =>
    i >= SHOWN_AT_FIRST &&
    q.suggestion !== null &&
    work.answers.headers[q.headerKey] === undefined &&
    !work.open.has(questionId('headers', q.headerKey));
  const folded = headers.filter(folds);
  const countOf = (action: Action) => folded.filter((q) => q.suggestion === action).length;
  return (
    <QuestionCard
      title={t('New function columns')}
      total={headers.length}
      open={headers.filter((q) => work.open.has(questionId('headers', q.headerKey))).length}
      text={t(
        'TMT does not know these columns. Add makes a new function, Same as reads the column as a function you have, Ignore leaves it out. The next import remembers it.',
      )}
    >
      <ul className="mt-2">
        {headers.map(
          (q, i) =>
            (all || !folds(q, i)) && (
              <HeaderRow
                key={q.headerKey}
                question={q}
                answer={answers[i]!}
                problem={problemOf(problems, 'headers', q.headerKey, t)}
                functions={functions.filter(
                  (f) => f.retiredAt === null && !takenBut(answers[i]!).has(f.id),
                )}
                onChange={(value) =>
                  work.answer('headers', { [q.headerKey]: { seen: headerSeen(q), value } })
                }
              />
            ),
        )}
      </ul>
      {folded.length > 0 && (
        <div className="-mx-2 mt-1 flex flex-wrap items-center gap-x-3 border-t pt-2 text-[13px] text-muted-foreground">
          <Button
            size="sm"
            variant="ghost"
            className="text-primary"
            aria-expanded={all}
            onClick={() => setAll((v) => !v)}
          >
            {all
              ? t('Show fewer')
              : t('Show all {columns}', { columns: pluralize(headers.length, 'column') })}
          </Button>
          {!all &&
            t('Not shown: {added} set to Add, {ignored} set to Ignore.', {
              added: countOf('add'),
              ignored: countOf('ignore'),
            })}
        </div>
      )}
    </QuestionCard>
  );
}

function HeaderRow({
  question: q,
  answer,
  problem,
  functions,
  onChange,
}: {
  question: CatalogImportHeaderDTO;
  answer: HeaderAnswer | null;
  problem: string | null;
  functions: readonly CatalogFunctionDTO[];
  onChange: (answer: HeaderAnswer) => void;
}) {
  const t = useT();
  const name = q.name || q.groupName;
  return (
    <QuestionRow name={name} problem={problem}>
      <div className="min-w-0 text-sm [overflow-wrap:anywhere]">
        <span className="font-semibold">{name}</span>{' '}
        <span className="text-muted-foreground">
          {q.groupName && q.name ? t('in {group}', { group: q.groupName }) : ''}
        </span>
        <span className="block text-[13px] text-muted-foreground">
          {q.markCount === 0
            ? t('No marks in this column')
            : pluralize(q.markCount, 'cell with a mark', 'cells with a mark')}
          {!q.canAdd &&
            ` · ${t('It has no group or its name is too long, so it cannot be added.')}`}
        </span>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {answer?.action === 'same_as' && (
          <ComboboxSelect
            className="w-64"
            aria-label={t('Same function as {name}', { name })}
            placeholder={t('Choose a function')}
            searchPlaceholder={t('Search function…')}
            emptyText={t(
              functions.length === 0
                ? 'No function is left: each one has its own column in this file.'
                : 'No functions match',
            )}
            value={answer.functionId === null ? null : String(answer.functionId)}
            onChange={(id) =>
              onChange({ action: 'same_as', functionId: id === null ? null : Number(id) })
            }
            options={functions.map((f) => ({
              value: String(f.id),
              label: f.name,
              hint: f.groupName,
            }))}
          />
        )}
        <SegmentedControl<Action | ''>
          aria-label={t('What to do with {name}', { name })}
          value={answer?.action ?? ''}
          onChange={(action) => action && onChange(answerFor(action))}
          options={HEADER_ACTIONS.filter((a) => q.canAdd || a.value !== 'add').map((a) => ({
            ...a,
            label: t(a.label),
          }))}
        />
      </div>
    </QuestionRow>
  );
}
