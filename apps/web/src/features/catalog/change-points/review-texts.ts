import {
  catalogChangePointListProblem,
  CATALOG_CONTROL_PATHS,
  hasSavableCharacters,
  type CatalogChangePointProblem,
  type CatalogControlPath,
  type CatalogFunctionDTO,
  type CatalogSetDetailDTO,
  type CatalogTouchedFunction,
} from '@tmt/shared';
import { formatDate, pluralize } from '@/lib/format';
import type { TFunction } from '@/lib/i18n';
import { CATALOG_CHANGE_DECISION_LABELS, CATALOG_SET_LABELS } from '@/lib/labels';
import { CONTROL_PATH_TEXTS } from '../spec-texts';
import {
  functionIssue,
  isDifferent,
  openForm,
  pointProblems,
  samePoint,
  type LookAgain,
  type PointDraft,
  type ReviewForm,
  type ReviewMode,
} from './review-form';

/** Name of each part of a point, as it stands above its field and in "what is missing". */
export const pointFieldNames = (t: TFunction): Record<CatalogChangePointProblem, string> => ({
  text: t('What changed'),
  functions: t('Functions it touches'),
  paths: t('App, Remote or both'),
  reason: t('Reason'),
  decision: t('Test it again?'),
});

/** What the person has to look at before the list is sent again. */
export const lookAgainTexts = (
  t: TFunction,
): Record<LookAgain, { title: string; text: string }> => ({
  finalised: {
    title: t('The set is Final now'),
    text: t(
      'Somebody else changed it first. Your change points stand after theirs. Check the list, write the reason for the edit and save. Nothing of yours is saved yet.',
    ),
  },
  reopened: {
    title: t('The set is Develop again'),
    text: t(
      'Your change points are still here. Check the list, then change the set to Final. Nothing is saved yet.',
    ),
  },
  classes: {
    title: t('The classes that use this set changed'),
    text: t(
      'Your decision is for all classes named above. Check them and press the button again. Nothing is saved yet.',
    ),
  },
  points: {
    title: t('There are change points now'),
    text: t(
      'You ticked that nothing changed, but somebody else added change points. Check the list and save again. Nothing is saved yet.',
    ),
  },
});

const BOTH_PATHS = '{name} via app and remote';

/** "Eco via app, Timer via app and remote", or "No function". */
export function touchedText(
  functions: readonly (CatalogTouchedFunction & { name: string })[],
  t: TFunction,
): string {
  if (functions.length === 0) return t('No function');
  return functions
    .map(({ name, controlPaths }) => {
      const [first] = controlPaths;
      return first && controlPaths.length < CATALOG_CONTROL_PATHS.length
        ? t(CONTROL_PATH_TEXTS[first].cell, { name })
        : t(BOTH_PATHS, { name });
    })
    .join(', ');
}

/** "2 change points: 1 to test again, 1 without a new test.", or that nothing changed. */
export function countsText(
  { test_again: again, no_new_test: none }: { test_again: number; no_new_test: number },
  t: TFunction,
): string {
  const n = again + none;
  if (n === 0) return t('Nothing changed in the unit.');
  return n === 1
    ? t('1 change point: {again} to test again, {none} without a new test.', { again, none })
    : t('{n} change points: {again} to test again, {none} without a new test.', { n, again, none });
}

/** "Final since Dec 17, 2026, same IDs. 2 change points: …" */
export const finalSinceText = (
  finalisedAt: string,
  counts: Parameters<typeof countsText>[0],
  t: TFunction,
): string =>
  `${t('Final since {date}, same IDs.', { date: formatDate(finalisedAt) })} ${countsText(counts, t)}`;

type SetUsers = Pick<CatalogSetDetailDTO, 'currentClasses'>;

/** "ACU35X", "3 classes", or null when no class uses the set now. */
export function usersName({ currentClasses }: SetUsers): string | null {
  const [first] = currentClasses;
  if (!first) return null;
  return currentClasses.length === 1
    ? first.code
    : pluralize(currentClasses.length, 'class', 'classes');
}

/** The first thing that keeps the list from being saved; null when it can be saved. */
export function missingText({
  form,
  mode,
  seen,
  functions,
  maxPoints,
  t,
}: {
  form: ReviewForm;
  mode: ReviewMode;
  seen: CatalogSetDetailDTO;
  functions: readonly CatalogFunctionDTO[] | undefined;
  maxPoints: number;
  t: TFunction;
}): string | null {
  const list = catalogChangePointListProblem(form.points.length, form.nothingChanged);
  if (list === 'nothing_chosen') return t('Add a change point or tick that nothing changed');
  if (list === 'too_many') return t('At most {n} change points', { n: maxPoints });
  for (const [i, point] of form.points.entries()) {
    const text = pointText(point, i + 1, functions, t);
    if (text) return text;
  }
  if (mode !== 'edit') return null;
  if (!isDifferent(form, seen, mode)) return t('Nothing is different from what is saved');
  if (form.reason.trim() === '') return t('Write the reason for the edit');
  return hasSavableCharacters(form.reason)
    ? null
    : t('The text has a character that cannot be saved');
}

function pointText(
  point: PointDraft,
  n: number,
  functions: readonly CatalogFunctionDTO[] | undefined,
  t: TFunction,
): string | null {
  for (const fn of point.functions) {
    const issue = functionIssue(fn, functions);
    if (issue === 'gone')
      return t('Change point {n}: take out {name}, it is no longer in the list', {
        n,
        name: fn.name,
      });
    if (issue === 'retired')
      return t('Change point {n}: take out {name}, it is retired', { n, name: fn.name });
  }
  const problems = pointProblems(point);
  if (problems.length === 0) return null;
  const names = pointFieldNames(t);
  const refused = [point.text, point.reason].some((v) => !hasSavableCharacters(v));
  if (refused) return t('Change point {n}: the text has a character that cannot be saved', { n });
  return t('Change point {n} still needs: {fields}', {
    n,
    fields: problems.map((p) => names[p]).join(', '),
  });
}

/** Names of the functions to test again on one path; the order is that of the catalog. */
export function testAgainNames(
  ids: readonly number[],
  points: readonly PointDraft[],
  functions: readonly CatalogFunctionDTO[],
): string[] {
  const order = new Map(functions.map((f, i) => [f.id, i]));
  const names = new Map(points.flatMap((p) => p.functions.map((f) => [f.functionId, f.name])));
  return ids
    .toSorted((a, b) => (order.get(a) ?? Infinity) - (order.get(b) ?? Infinity) || a - b)
    .map((id) => functions[order.get(id) ?? -1]?.name ?? names.get(id) ?? '');
}

export const AGAIN_TEXTS: Record<CatalogControlPath, string> = {
  app: 'To be tested again via app: {names}.',
  remote: 'To be tested again via remote: {names}.',
};

/** What somebody else changed in the set, for "Show the new value". */
export function setDifferences(
  seen: CatalogSetDetailDTO,
  now: CatalogSetDetailDTO,
  t: TFunction,
): { label: string; value: string }[] {
  const rows: { label: string; value: string }[] = [];
  if (seen.label !== now.label)
    rows.push({ label: t('Label'), value: CATALOG_SET_LABELS[now.label] });
  const codes = (set: CatalogSetDetailDTO) => set.currentClasses.map((c) => c.code).join(', ');
  if (codes(seen) !== codes(now))
    rows.push({ label: t('Used by'), value: codes(now) || t('No class') });
  const [before, after] = [seen, now].map((set) => openForm(set, 'edit').points) as [
    PointDraft[],
    PointDraft[],
  ];
  const line = (p: PointDraft) =>
    [
      p.text,
      touchedText(p.functions, t),
      p.decision && CATALOG_CHANGE_DECISION_LABELS[p.decision],
      p.reason,
    ].join(' · ');
  for (const point of after) {
    const old = before.find((p) => p.id === point.id);
    if (old && samePoint(old, point)) continue;
    rows.push({ label: old ? t('Changed point') : t('New point'), value: line(point) });
  }
  for (const point of before)
    if (!after.some((p) => p.id === point.id))
      rows.push({ label: t('Withdrawn point'), value: point.text });
  if (now.finalisedAt !== null && after.length === 0 && (!seen.finalisedAt || before.length > 0))
    rows.push({ label: t('Change points'), value: t('Nothing changed in the unit.') });
  return rows;
}
