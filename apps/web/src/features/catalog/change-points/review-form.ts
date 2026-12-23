import {
  catalogChangePointProblems,
  finaliseCatalogSetSchema,
  updateCatalogChangePointsSchema,
  type CatalogChangePointDraft,
  type CatalogChangePointDTO,
  type CatalogControlPath,
  type CatalogFunctionDTO,
  type CatalogSetDetailDTO,
  type FinaliseCatalogSetInput,
  type UpdateCatalogChangePointsInput,
} from '@tmt/shared';

/** What the dialog does: Change to Final, or Edit change points. */
export type ReviewMode = 'finalise' | 'edit';

export interface DraftFunction {
  functionId: number;
  name: string;
  controlPaths: CatalogControlPath[];
  /** Paths the saved point has already: they may stay when the function is retired. */
  stored: readonly CatalogControlPath[];
}

export interface PointDraft extends CatalogChangePointDraft {
  /** Of the card, as long as the dialog is open. */
  key: string;
  /** Null = not saved yet. */
  id: number | null;
  functions: DraftFunction[];
}

export interface ReviewForm {
  points: PointDraft[];
  nothingChanged: boolean;
  /** Of an edit; each point has its own besides. */
  reason: string;
}

/** True when the IDs were corrected for every class: the set is only kept, nothing is saved in it. */
export const isCorrectedAway = (
  set: Pick<CatalogSetDetailDTO, 'currentClasses' | 'pastClasses'>,
): boolean => set.currentClasses.length === 0 && set.pastClasses.length === 0;

/** What can be done with the set as it is; null for a Final set that nobody reviewed. */
export function reviewModeOf(set: CatalogSetDetailDTO): ReviewMode | null {
  if (isCorrectedAway(set)) return null;
  if (set.label === 'develop') return 'finalise';
  return set.finalisedAt === null ? null : 'edit';
}

const savedPoint = (point: CatalogChangePointDTO): PointDraft => ({
  key: `saved-${point.id}`,
  id: point.id,
  text: point.text,
  decision: point.decision,
  reason: point.reason,
  functions: point.functions.map(({ functionId, name, controlPaths }) => ({
    functionId,
    name,
    controlPaths,
    stored: controlPaths,
  })),
});

export const newPoint = (key: string): PointDraft => ({
  key,
  id: null,
  text: '',
  decision: null,
  reason: '',
  functions: [],
});

/** The form as it opens: empty for Change to Final, the saved points for an edit. */
export function openForm(set: CatalogSetDetailDTO, mode: ReviewMode): ReviewForm {
  const points = mode === 'edit' ? set.changePoints.map(savedPoint) : [];
  return { points, nothingChanged: mode === 'edit' && points.length === 0, reason: '' };
}

const functionsKey = (functions: PointDraft['functions']) =>
  JSON.stringify(
    functions
      .map((f) => [f.functionId, [...f.controlPaths].sort()] as const)
      .sort(([a], [b]) => a - b),
  );
const FIELDS = ['text', 'decision', 'reason', 'functions'] as const;
type Field = (typeof FIELDS)[number];
const sameField = (a: PointDraft, b: PointDraft, field: Field) =>
  field === 'functions'
    ? functionsKey(a.functions) === functionsKey(b.functions)
    : a[field] === b[field];
export const samePoint = (a: PointDraft, b: PointDraft) =>
  FIELDS.every((field) => sameField(a, b, field));

/** True when closing would lose something the person typed or chose. */
export function isTouched(form: ReviewForm, set: CatalogSetDetailDTO, mode: ReviewMode): boolean {
  return form.reason.trim() !== '' || isDifferent(form, set, mode);
}

/** True when the list is not as it was saved. */
export function isDifferent(form: ReviewForm, set: CatalogSetDetailDTO, mode: ReviewMode): boolean {
  const saved = openForm(set, mode);
  return (
    form.nothingChanged !== saved.nothingChanged ||
    form.points.length !== saved.points.length ||
    form.points.some((p, i) => p.id !== saved.points[i]!.id || !samePoint(p, saved.points[i]!))
  );
}

/** Why a function cannot be saved: deleted or merged meanwhile, or retired and newly chosen. */
export type FunctionIssue = 'gone' | 'retired';

/** `list` = every function there is now; undefined while it loads. */
export function functionIssue(
  fn: DraftFunction,
  list: readonly CatalogFunctionDTO[] | undefined,
): FunctionIssue | null {
  if (!list) return null;
  const now = list.find((f) => f.id === fn.functionId);
  if (!now) return 'gone';
  const added = fn.controlPaths.some((path) => !fn.stored.includes(path));
  return now.retiredAt !== null && added ? 'retired' : null;
}

/** Why the person has to look at the list again before it is sent. */
export type LookAgain = 'finalised' | 'reopened' | 'classes' | 'points';

export interface RebasedReview {
  mode: ReviewMode;
  form: ReviewForm;
  look: LookAgain | null;
}

const asNew = (point: PointDraft): PointDraft => ({
  ...point,
  id: null,
  functions: point.functions.map((f) => ({ ...f, stored: [] })),
});

const classKey = (set: CatalogSetDetailDTO) =>
  set.currentClasses
    .map((c) => c.id)
    .sort((a, b) => a - b)
    .join();

/** One point both have: the fields the person changed, the others as somebody else saved them. */
function mergePoint(mine: PointDraft, seen: PointDraft, theirs: PointDraft): PointDraft {
  const changed = (field: Field) => !sameField(mine, seen, field);
  return {
    ...theirs,
    key: mine.key,
    text: changed('text') ? mine.text : theirs.text,
    decision: changed('decision') ? mine.decision : theirs.decision,
    reason: changed('reason') ? mine.reason : theirs.reason,
    functions: changed('functions')
      ? mine.functions.map((f) => ({
          ...f,
          stored: theirs.functions.find((x) => x.functionId === f.functionId)?.stored ?? [],
        }))
      : theirs.functions,
  };
}

/** The person's own edits on top of the list somebody else saved. */
function mergePoints(mine: PointDraft[], seen: PointDraft[], theirs: PointDraft[]): PointDraft[] {
  const byId = (points: PointDraft[], id: number | null) =>
    id === null ? undefined : points.find((p) => p.id === id);
  const kept = theirs.flatMap((point) => {
    const before = byId(seen, point.id);
    if (!before) return [point];
    const own = byId(mine, point.id);
    return own ? [mergePoint(own, before, point)] : [];
  });
  const own = mine.filter((point) => {
    if (byId(theirs, point.id)) return false;
    // Taken away by somebody else: it comes back only when the person had changed it.
    const before = byId(seen, point.id);
    return !before || !samePoint(point, before);
  });
  return [...kept, ...own.map(asNew)];
}

/**
 * "Apply mine again" after a 409: what the person typed on top of the set as it is now; null when
 * there is no list to add to: the set is Final without a review, or its IDs were corrected.
 */
export function rebaseReview(
  form: ReviewForm,
  mode: ReviewMode,
  seen: CatalogSetDetailDTO,
  now: CatalogSetDetailDTO,
): RebasedReview | null {
  const next = reviewModeOf(now);
  if (next === null) return null;
  const sameClasses = classKey(seen) === classKey(now);
  if (next === 'finalise')
    return {
      mode: next,
      form: mode === 'finalise' ? form : { ...form, points: form.points.map(asNew) },
      look: mode === 'edit' ? 'reopened' : sameClasses ? null : 'classes',
    };
  const before = openForm(seen, mode).points;
  const points = mergePoints(form.points, before, openForm(now, next).points);
  const contradicts = form.nothingChanged && points.length > 0;
  return {
    mode: next,
    form: { ...form, points, nothingChanged: form.nothingChanged && !contradicts },
    look:
      mode === 'finalise' ? 'finalised' : contradicts ? 'points' : sameClasses ? null : 'classes',
  };
}

const bodyPoints = (form: ReviewForm) =>
  form.points.map(({ id, text, decision, reason, functions }) => ({
    id,
    text,
    decision,
    reason,
    functions: functions.map(({ functionId, controlPaths }) => ({ functionId, controlPaths })),
  }));

/** Body of Change to Final; it names every class that uses the set as the person saw it. */
export const finaliseBody = (
  form: ReviewForm,
  seen: CatalogSetDetailDTO,
): FinaliseCatalogSetInput =>
  finaliseCatalogSetSchema.parse({
    points: bodyPoints(form),
    nothingChanged: form.nothingChanged,
    updatedAt: seen.updatedAt,
    classIds: seen.currentClasses.map((c) => c.id),
  });

export const changePointsBody = (
  form: ReviewForm,
  seen: CatalogSetDetailDTO,
): UpdateCatalogChangePointsInput =>
  updateCatalogChangePointsSchema.parse({
    points: bodyPoints(form),
    nothingChanged: form.nothingChanged,
    reason: form.reason,
    updatedAt: seen.updatedAt,
  });

/** Problems of a point that the shared rules know. */
export const pointProblems = (point: PointDraft) => catalogChangePointProblems(point);
