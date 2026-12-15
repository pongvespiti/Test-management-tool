import { NO_ASSIGNEE, NO_FIXING_TEAM } from '@tmt/shared';
import { toId } from './forms';

/** A person picked in a filter menu: a user id, or `'me'` (resolved by the page). */
export type PersonPick = number | 'me';

/** `3,8` → [3, 8]; anything that is not an id is dropped, twins once. */
export function idsOf(value: string | null): number[] {
  if (!value) return [];
  return [...new Set(value.split(',').map((v) => toId(v.trim())))].filter(
    (v): v is number => v !== null,
  );
}

/** `me,3` → ['me', 3]. */
export function peopleOf(value: string | null): PersonPick[] {
  if (!value) return [];
  const me: PersonPick[] = value.split(',').includes('me') ? ['me'] : [];
  return [...me, ...idsOf(value)];
}

/** An assignee picked in a filter menu: a person, or `'none'` (defects with no assignee). */
export type AssigneePick = PersonPick | typeof NO_ASSIGNEE;

/** `me,none,3` → ['me', 'none', 3]. */
export function assigneesOf(value: string | null): AssigneePick[] {
  if (!value) return [];
  const none: AssigneePick[] = value.split(',').includes(NO_ASSIGNEE) ? [NO_ASSIGNEE] : [];
  const [first, ...rest] = peopleOf(value);
  return first === 'me' ? [first, ...none, ...rest] : [...none, ...peopleOf(value)];
}

/** A fixing team picked in a filter menu: a team id, or `'none'` (defects sent to no team). */
export type TeamPick = number | typeof NO_FIXING_TEAM;

/** `none,3` → ['none', 3]. */
export function teamsOf(value: string | null): TeamPick[] {
  if (!value) return [];
  const none: TeamPick[] = value.split(',').includes(NO_FIXING_TEAM) ? [NO_FIXING_TEAM] : [];
  return [...none, ...idsOf(value)];
}

/** The values of a listed enum found in `a,b` (order of the enum, unknown ones dropped). */
export function enumsOf<T extends string>(all: readonly T[], value: string | null): T[] {
  if (!value) return [];
  const wanted = new Set(value.split(','));
  return all.filter((v) => wanted.has(v));
}

/** `[3, 8]` → `'3,8'`, empty → null (the parameter is removed). */
export function listParam(values: readonly (number | string)[] | undefined): string | null {
  return values?.length ? values.join(',') : null;
}
