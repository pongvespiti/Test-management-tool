import type { TestPlanItemDTO } from '@tmt/shared';

/** The fields of a test plan row that are edited in its dialog and saved together. */
export interface Draft {
  subTopic: string;
  purpose: string;
  category: string;
  environment: string;
  device: string;
  pic: string;
  result: string;
  docNo: string;
  remark: string;
  notTested: boolean;
  suiteIds: number[];
}

export const draftOf = (r: TestPlanItemDTO): Draft => ({
  subTopic: r.subTopic,
  purpose: r.purpose,
  category: r.category,
  environment: r.environment,
  device: r.device,
  pic: r.pic,
  result: r.result,
  docNo: r.docNo,
  remark: r.remark,
  notTested: r.notTested,
  suiteIds: r.suiteIds,
});

/** Equal as the person sees it: the linked suites are a set of ticks, their order means nothing. */
const sameValue = (a: Draft[keyof Draft], b: Draft[keyof Draft]) =>
  Array.isArray(a) && Array.isArray(b)
    ? a.length === b.length && a.every((id) => b.includes(id))
    : a === b;

const fieldsOf = (draft: Draft) => Object.keys(draft) as (keyof Draft)[];

export const sameDraft = (a: Draft, b: Draft): boolean =>
  fieldsOf(a).every((key) => sameValue(a[key], b[key]));

/**
 * The draft after the row was read again while open (a table or picture was saved): a field the
 * person has not changed since `before` takes the new value, a changed one is kept.
 */
export function rebaseDraft(draft: Draft, before: Draft, next: Draft): Draft {
  const kept = fieldsOf(draft).filter((key) => !sameValue(draft[key], before[key]));
  return { ...next, ...Object.fromEntries(kept.map((key) => [key, draft[key]])) };
}
