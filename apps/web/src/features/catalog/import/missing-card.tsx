'use client';

import type { CatalogImportMissingDTO, CatalogImportPreviewDTO } from '@tmt/shared';
import { SegmentedControl } from '@/components/common/list-controls';
import { MonoId } from '@/components/common/mono-id';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { useT } from '@/lib/i18n';
import type { MissingAnswer } from './import-answers';
import { missingAnswerOf, missingSeen, questionId } from './import-questions';
import { ModelLink } from './model-link';
import { problemOf } from './problem-text';
import { QuestionCard, QuestionRow } from './question-card';
import type { CatalogImportWork } from './use-catalog-import';

type Action = MissingAnswer['action'];
export const MISSING_ACTIONS: readonly { value: Action; label: string }[] = [
  { value: 'keep', label: 'Two models' },
  { value: 'rename', label: 'Same model, new code' },
];

/** Models the file does not have while it has new codes: gone from the file, or renamed in it. */
export function MissingCard({
  work,
  preview,
}: {
  work: CatalogImportWork;
  preview: CatalogImportPreviewDTO;
}) {
  const t = useT();
  const { missing, problems } = preview;
  const answers = missing.map((q) => missingAnswerOf(work.answers, q));
  const takenBut = (own: MissingAnswer | null) =>
    answers.flatMap((a) => (a !== own && a?.action === 'rename' ? [a.code] : []));
  return (
    <QuestionCard
      title={t('Models that are not in the file')}
      total={missing.length}
      open={missing.filter((q) => work.open.has(questionId('missing', q.modelId))).length}
      text={t(
        'The file has new codes. Say whether one of them is the same model under a new code. It then keeps its IDs, spec and history.',
      )}
    >
      <ul className="mt-2">
        {missing.map((q, i) => (
          <MissingRow
            key={q.modelId}
            question={q}
            answer={answers[i]!}
            codes={q.newCodes.filter((code) => !takenBut(answers[i]!).includes(code))}
            problem={problemOf(problems, 'missing', q.modelId, t)}
            onChange={(value) =>
              work.answer('missing', { [q.modelId]: { seen: missingSeen(q), value } })
            }
          />
        ))}
      </ul>
    </QuestionCard>
  );
}

function MissingRow({
  question: q,
  answer,
  codes,
  problem,
  onChange,
}: {
  question: CatalogImportMissingDTO;
  answer: MissingAnswer | null;
  codes: readonly string[];
  problem: string | null;
  onChange: (answer: MissingAnswer) => void;
}) {
  const t = useT();
  return (
    <QuestionRow name={q.code} problem={problem}>
      <span className="text-sm">
        <ModelLink code={q.code} modelId={q.modelId} />{' '}
        <MonoId className="text-muted-foreground">{q.refNo}</MonoId>
      </span>
      <div className="flex flex-wrap items-center gap-2">
        {answer?.action === 'rename' && (
          <Select
            value={answer.code ?? ''}
            onValueChange={(code) => onChange({ action: 'rename', code })}
          >
            <SelectTrigger
              size="sm"
              className="w-44 font-mono"
              aria-label={t('New code of {code}', { code: q.code })}
            >
              <SelectValue placeholder={t('Choose the code')} />
            </SelectTrigger>
            <SelectContent>
              {codes.map((code) => (
                <SelectItem key={code} value={code} className="font-mono">
                  {code}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}
        <SegmentedControl<Action | ''>
          aria-label={t('What {code} is', { code: q.code })}
          value={answer?.action ?? ''}
          onChange={(action) =>
            action && onChange(action === 'keep' ? { action } : { action, code: null })
          }
          options={MISSING_ACTIONS.map((a) => ({ ...a, label: t(a.label) }))}
        />
      </div>
    </QuestionRow>
  );
}
