/**
 * Pure rules of the Defects filter menus' value counts (`GET …/defects/facets`). A defect counts
 * for the build it was found in and the build it was fixed in (the build filter matches either).
 */
import type { DefectFacetsDTO, DefectFacetsQuery } from '@tmt/shared';
import { NO_ASSIGNEE, NO_FIXING_TEAM } from '@tmt/shared';
import { countBy } from '../../common/lists/facets.js';

export interface FacetDefect {
  status: string;
  severity: string;
  priority: string;
  releaseId: number | null;
  assigneeId: number | null;
  fixingTeamId: number | null;
  foundInBuildId: number | null;
  fixedInBuildId: number | null;
}

/** Menus counted value by value (`stuck` is one number, counted apart). */
export type DefectFacetField = Exclude<keyof DefectFacetsDTO, 'stuck'>;
type Field = DefectFacetField;

/**
 * The filters each count leaves out. The status pills and the assignee counts (the "Who holds
 * them" strip) also ignore the Stuck view, so they keep their numbers while it is pressed; the
 * Stuck count ignores the status pills.
 */
export const DEFECT_FACET_LEFT_OUT: Record<Field, readonly (keyof DefectFacetsQuery)[]> = {
  status: ['status', 'stuck'],
  severity: ['severity'],
  priority: ['priority'],
  release: ['releaseId'],
  build: ['buildId'],
  assignee: ['assigneeId', 'stuck'],
  team: ['fixingTeamId'],
};
export const DEFECT_STUCK_LEFT_OUT: readonly (keyof DefectFacetsQuery)[] = ['status'];

const id = (v: number | null) => (v === null ? null : String(v));

const KEYS: Record<Field, (d: FacetDefect) => (string | null)[]> = {
  status: (d) => [d.status],
  severity: (d) => [d.severity],
  priority: (d) => [d.priority],
  release: (d) => [id(d.releaseId)],
  build: (d) => [id(d.foundInBuildId), id(d.fixedInBuildId)],
  assignee: (d) => [d.assigneeId === null ? NO_ASSIGNEE : String(d.assigneeId)],
  team: (d) => [d.fixingTeamId === null ? NO_FIXING_TEAM : String(d.fixingTeamId)],
};

export function countDefectFacet(field: Field, defects: readonly FacetDefect[]) {
  return countBy(defects, KEYS[field]);
}
