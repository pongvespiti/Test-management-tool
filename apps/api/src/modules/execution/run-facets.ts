/**
 * Pure rules of the Test runs filter menus' value counts (`GET …/runs/facets`): which filters a
 * menu leaves out, and how one run is counted. Topic keys are the topic in lower case (a suite
 * without a topic stands for its own name), as the topic filter matches without case.
 */
import type { ListRunGroupsQuery, RunFacetsDTO } from '@tmt/shared';
import { countBy } from '../../common/lists/facets.js';

export interface FacetRun {
  planId: number;
  testerId: number | null;
  buildId: number | null;
  plan: { status: string };
  suite: { id: number; name: string; topic: string | null };
}

type Field = keyof RunFacetsDTO;

/** Filters each menu leaves out: its own (Topic also drops the sub topic under it). */
export const RUN_FACET_LEFT_OUT: Record<Field, readonly (keyof ListRunGroupsQuery)[]> = {
  plan: ['planId'],
  topic: ['topic', 'suiteId'],
  suite: ['suiteId'],
  planStatus: ['planStatus'],
  tester: ['testerId'],
  build: ['buildId'],
};

const topicKey = (run: FacetRun) => (run.suite.topic ?? run.suite.name).trim().toLowerCase();

const KEYS: Record<Field, (run: FacetRun) => (string | null)[]> = {
  plan: (r) => [String(r.planId)],
  topic: (r) => [topicKey(r)],
  suite: (r) => [String(r.suite.id)],
  planStatus: (r) => [r.plan.status],
  tester: (r) => [r.testerId === null ? null : String(r.testerId)],
  build: (r) => [r.buildId === null ? null : String(r.buildId)],
};

export function countRunFacet(field: Field, runs: readonly FacetRun[]) {
  return countBy(runs, KEYS[field]);
}
