/** The choices of the Team page kept in the address: release, view, search and filters. */
import { TEAM_VIEWS, type TeamReleaseChoice, type TeamView, type TopicState } from '@tmt/shared';
import { toId } from '@/lib/forms';
import type { TeamQueryFilters } from '@/services/team';

export interface TeamChoices {
  /** Undefined = the default of the server. */
  release?: TeamReleaseChoice;
  view: TeamView;
  q: string;
  person?: number;
  topic?: string;
  suiteId?: number;
  state?: TopicState;
  buildId?: number;
  dueBefore?: string;
  noDue?: boolean;
  /** By person instead of by topic; with `person` it is the opened person. */
  by?: 'people';
  /** Which people the table of By person shows. */
  who?: PeopleFilter;
}

export const PEOPLE_FILTERS = ['overdue', 'free'] as const;
export type PeopleFilter = (typeof PEOPLE_FILTERS)[number];

/** Name in the address of each choice. */
const PARAMS = {
  release: 'release',
  view: 'view',
  q: 'q',
  person: 'person',
  topic: 'topic',
  suiteId: 'suite',
  state: 'state',
  buildId: 'build',
  dueBefore: 'due',
  noDue: 'nodue',
  by: 'by',
  who: 'who',
} as const satisfies Record<keyof TeamChoices, string>;

const FILTER_KEYS = [
  'person',
  'topic',
  'suiteId',
  'state',
  'buildId',
  'dueBefore',
  'noDue',
] as const;

/** Links made before the redesign: `?show=unassigned|overdue`. */
const OLD_VIEW_PARAM = 'show';
const OLD_VIEWS: Record<string, TeamView> = { unassigned: 'noTester', overdue: 'overdue' };
const STATES: readonly string[] = ['not_started', 'in_progress', 'done'] satisfies TopicState[];
const DATE = /^\d{4}-\d{2}-\d{2}$/;

const oneOf = <T extends string>(value: string | null, list: readonly string[]): T | undefined =>
  value !== null && list.includes(value) ? (value as T) : undefined;

function parseRelease(value: string | null): TeamReleaseChoice | undefined {
  if (value === 'active' || value === 'all' || value === 'none') return value;
  return toId(value) ?? undefined;
}

/** What the address says. A value that cannot be right counts as not set. */
export function parseTeamUrl(params: URLSearchParams): TeamChoices {
  const get = (key: keyof TeamChoices) => params.get(PARAMS[key]);
  const due = get('dueBefore');
  return {
    release: parseRelease(get('release')),
    view:
      oneOf<TeamView>(get('view'), TEAM_VIEWS) ??
      OLD_VIEWS[params.get(OLD_VIEW_PARAM) ?? ''] ??
      'all',
    q: get('q') ?? '',
    person: toId(get('person')) ?? undefined,
    topic: get('topic')?.trim() || undefined,
    suiteId: toId(get('suiteId')) ?? undefined,
    state: oneOf<TopicState>(get('state'), STATES),
    buildId: toId(get('buildId')) ?? undefined,
    dueBefore: due && DATE.test(due) && !Number.isNaN(Date.parse(due)) ? due : undefined,
    noDue: get('noDue') === 'true' || undefined,
    by: oneOf<'people'>(get('by'), ['people']),
    who: oneOf<PeopleFilter>(get('who'), PEOPLE_FILTERS),
  };
}

/** The address with these choices changed; an empty value removes its part. */
export function withTeamChoices(
  params: URLSearchParams,
  change: Partial<TeamChoices>,
): URLSearchParams {
  const out = new URLSearchParams(params);
  for (const [key, value] of Object.entries(change) as [keyof TeamChoices, unknown][]) {
    const name = PARAMS[key];
    if (key === 'view') out.delete(OLD_VIEW_PARAM);
    const empty = value === undefined || value === '' || value === false;
    if (empty || (key === 'view' && value === 'all')) out.delete(name);
    else out.set(name, String(value));
  }
  return out;
}

/** Everything but the release: what "Clear all" removes. */
export const NO_FILTERS: Partial<TeamChoices> = {
  view: 'all',
  q: '',
  who: undefined,
  ...Object.fromEntries(FILTER_KEYS.map((key) => [key, undefined])),
};

/** By person with nobody opened: the table of everybody. */
export const isPeopleTable = (c: TeamChoices): boolean =>
  c.by === 'people' && c.person === undefined;

/** A view, search or filter is on: the list shows the matching runs under their topics. */
export function isNarrowed(c: TeamChoices): boolean {
  return c.view !== 'all' || c.q.trim() !== '' || FILTER_KEYS.some((k) => c[k] !== undefined);
}

/** The same choices as the query of the reads. */
export function teamQueryFilters(c: TeamChoices): TeamQueryFilters {
  const { view, q, by: _by, who: _who, ...rest } = c;
  // In the table the search is over names, which the reads of the runs do not take part in.
  if (isPeopleTable(c)) return { release: c.release };
  return {
    ...rest,
    ...(view !== 'all' && { view }),
    ...(q.trim() && { q: q.trim() }),
  };
}
