import type { CatalogImportProblemDTO } from '@tmt/shared';
import { formatDate } from '@/lib/format';
import type { TFunction } from '@/lib/i18n';
import { CATALOG_SET_LABELS } from '@/lib/labels';
import type { AnswerList } from './import-answers';

type Problem = CatalogImportProblemDTO;

/** Why an answer is not possible; null = there is only no answer yet. */
export function problemText(problem: Problem, t: TFunction): string | null {
  switch (problem.problem) {
    case 'missing':
      return null;
    case 'not_asked':
    case 'not_possible':
      return t('This answer is not possible. Choose another one.');
    case 'function_taken':
      return t('Another column of the file is this function already. Choose another one.');
    case 'code_taken':
      return t('Another model already has the class code {code}. Choose another class.', {
        code: problem.code,
      });
    case 'size_retired':
      return t('This class is retired. Restore it in Manage lists, or choose another one.');
    case 'label':
      return t('The same four IDs already have the label {label}. Choose that label here too.', {
        label: problem.label && CATALOG_SET_LABELS[problem.label],
      });
    case 'start': {
      const { earliestStart: from, latestStart: to } = problem.start ?? {};
      if (from && to)
        return t('Choose a day from {from} to {to}.', {
          from: formatDate(from),
          to: formatDate(to),
        });
      return t('This date overlaps another period of the class.');
    }
  }
}

/** The text for one question of a list. */
export function problemOf(
  problems: readonly Problem[],
  list: AnswerList,
  key: string | number,
  t: TFunction,
): string | null {
  const found = problems.find((p) => p.list === list && p.key === String(key));
  return found ? problemText(found, t) : null;
}
