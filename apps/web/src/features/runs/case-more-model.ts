import {
  parseReferences,
  type FieldDef,
  type RunCaseDTO,
  type RunDTO,
  type UserRef,
} from '@tmt/shared';

/** The groups the "More" row can hold; the row lists only those the case really has. */
export type MoreGroupKey = 'owner' | 'references' | 'custom' | 'note';

export interface MoreGroup {
  key: MoreGroupKey;
  /** Shown beside the label when the group holds a list (references, custom fields). */
  count: number | null;
}

export interface MoreContent {
  /** The case owner, only when it is somebody other than the author. */
  owner: UserRef | null;
  references: string[];
  custom: { def: FieldDef; value: string }[];
  note: string | null;
}

/** What the "More" row shows for one run case (all of it comes from the library case). */
export function moreContent(
  rc: RunCaseDTO,
  run: RunDTO,
  author: UserRef | null | undefined,
  owner: UserRef | null | undefined,
): MoreContent {
  return {
    owner: owner && owner.id !== author?.id ? owner : null,
    references: parseReferences(rc.references),
    custom: run.suite.fieldDefs
      .filter((def) => (rc.custom[def.key] ?? '').trim() !== '')
      .map((def) => ({ def, value: rc.custom[def.key]! })),
    note: rc.caseRemark?.trim() ? rc.caseRemark : null,
  };
}

/** The groups that have something to show, in the order of the row. */
export function moreGroups(c: MoreContent): MoreGroup[] {
  const groups: MoreGroup[] = [];
  if (c.owner) groups.push({ key: 'owner', count: null });
  if (c.references.length > 0) groups.push({ key: 'references', count: c.references.length });
  if (c.custom.length > 0) groups.push({ key: 'custom', count: c.custom.length });
  if (c.note) groups.push({ key: 'note', count: null });
  return groups;
}
