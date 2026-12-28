/**
 * Single source of status colours (mockup palette, WCAG AA text contrast) and labels.
 * `fg` text on `bg` ≥ 4.5:1; `solid` takes white text; `bar` is used in stacked progress bars
 * where neighbouring colours also differ in lightness.
 */
import {
  type AppSupportFace,
  type CasePriority,
  type CatalogChangeDecision,
  type CatalogMarketStatus,
  type CatalogProposalStatus,
  type CatalogSetLabel,
  type TopicJudgement,
  type CaseStatus,
  type DefectPriority,
  type DefectSeverity,
  type DefectStatus,
  type DeviceStatus,
  type Judgement,
  type MatrixCell,
  type PlanStatus,
  type ReleaseStatus,
  type ResultStatus,
  type RunUnitState,
  type ServerTone,
  type StandRequestStatus,
} from '@tmt/shared';
import {
  CASE_PRIORITY_LABELS,
  CASE_STATUS_LABELS,
  DEFECT_PRIORITY_LABELS,
  DEFECT_SEVERITY_LABELS,
  DEFECT_STATUS_LABELS,
  DEVICE_STATUS_LABELS,
  JUDGEMENT_LABELS,
  MATRIX_CELL_LABELS,
  PLAN_STATUS_LABELS,
  RELEASE_STATUS_LABELS,
  RESULT_LABELS,
} from '@/lib/labels';

export interface Tone {
  fg: string;
  bg: string;
  border?: string;
  dashed?: boolean;
}

export interface ResultTone extends Tone {
  solid: string;
  bar: string;
}

export const GREEN: Tone = { fg: '#237032', bg: '#EBFBEE' };
export const RED: Tone = { fg: '#C92A2A', bg: '#FFF5F5' };
export const TEAL: Tone = { fg: '#0B7285', bg: '#E3FAFC' };
export const ORANGE: Tone = { fg: '#B45309', bg: '#FFF4E6' };
export const GRAY: Tone = { fg: '#495057', bg: '#F1F3F5' };
export const BLUE: Tone = { fg: '#1864AB', bg: '#E7F5FF' };
export const VIOLET: Tone = { fg: '#6741D9', bg: '#F3F0FF' };
export const OUTLINE: Tone = { fg: '#5C6670', bg: '#FFFFFF', border: '#ADB5BD', dashed: true };

export const RESULT_TONES: Record<ResultStatus, ResultTone> = {
  untested: { ...OUTLINE, solid: '#5C6670', bar: '#E9ECEF' },
  ok: { ...GREEN, solid: '#237032', bar: '#40C057' },
  ng: { ...RED, solid: '#C92A2A', bar: '#C92A2A' },
  ok_cond: { ...TEAL, solid: '#0B7285', bar: '#0C8599' },
  blocked: { ...ORANGE, solid: '#B45309', bar: '#F08C00' },
  nt: { ...GRAY, solid: '#495057', bar: '#495057' },
  na: { ...GRAY, solid: '#495057', bar: '#ADB5BD' },
};

/** Order used in legends and stacked bars (untested last = remaining track). */
export const RESULT_BAR_ORDER: ResultStatus[] = [
  'ok',
  'ok_cond',
  'ng',
  'blocked',
  'nt',
  'na',
  'untested',
];

export const JUDGEMENT_TONES: Record<Judgement, Tone & { solid: string }> = {
  pass: { ...GREEN, solid: '#237032' },
  pass_with_condition: { ...TEAL, solid: '#0B7285' },
  not_pass: { ...RED, solid: '#C92A2A' },
};

export const PLAN_STATUS_TONES: Record<PlanStatus, Tone> = {
  draft: GRAY,
  in_progress: BLUE,
  completed: GREEN,
};

export const RELEASE_STATUS_TONES: Record<ReleaseStatus, Tone> = {
  planned: GRAY,
  active: BLUE,
  completed: GREEN,
};

export const STAND_REQUEST_STATUS_TONES: Record<StandRequestStatus, Tone> = {
  requested: ORANGE,
  accepted: BLUE,
  done: GREEN,
  rejected: RED,
  cancelled: GRAY,
};

export const DEVICE_STATUS_TONES: Record<DeviceStatus, Tone> = {
  available: GREEN,
  in_use: BLUE,
  repair: ORANGE,
};

export const CASE_STATUS_TONES: Record<CaseStatus, Tone> = {
  draft: GRAY,
  in_review: VIOLET,
  ready: GREEN,
  deprecated: { fg: '#868E96', bg: '#F8F9FA', border: '#DEE2E6' },
};

export const DEFECT_STATUS_TONES: Record<DefectStatus, Tone> = {
  new: GRAY,
  open: BLUE,
  assigned: VIOLET,
  in_progress: ORANGE,
  resolved: GREEN,
  ready_for_verification: TEAL,
  closed: GRAY,
  reopened: RED,
  rejected: { fg: '#868E96', bg: '#F8F9FA', border: '#DEE2E6' },
};

/** Case priority: coloured dot + text, same visual language as defect severity. */
export const CASE_PRIORITY_DOTS: Record<CasePriority, string> = {
  critical: '#9B1C1C',
  high: '#E8590C',
  medium: '#1C7ED6',
  low: '#ADB5BD',
};

/** Severity is shown as a coloured dot + dark text (different visual language from statuses). */
export const SEVERITY_DOTS: Record<DefectSeverity, string> = {
  critical: '#9B1C1C',
  major: '#E8590C',
  minor: '#FAB005',
  trivial: '#ADB5BD',
};

/** Defects over time and by source: blue = open or opened, green = closed (red stays for NG and Critical). */
export const DEFECT_FLOW_COLORS = { open: 'var(--chart-1)', closed: '#2F9E44' } as const;

export const PRIORITY_COLORS: Record<DefectPriority, string> = {
  high: '#C92A2A',
  medium: '#1971C2',
  low: '#868E96',
};

export const MATRIX_TONES: Record<MatrixCell, Tone> = {
  pass: GREEN,
  pass_cond: TEAL,
  ng: RED,
  blocked: ORANGE,
  in_progress: BLUE,
  untested: OUTLINE,
  na: GRAY,
  nt: GRAY,
};

export const ROLE_TONES = {
  lead: VIOLET,
  manager: TEAL,
  developer: ORANGE,
  tester: BLUE,
  viewer: GRAY,
} as const;

export const labels = {
  result: RESULT_LABELS,
  judgement: JUDGEMENT_LABELS,
  planStatus: PLAN_STATUS_LABELS,
  releaseStatus: RELEASE_STATUS_LABELS,
  caseStatus: CASE_STATUS_LABELS,
  defectStatus: DEFECT_STATUS_LABELS,
  deviceStatus: DEVICE_STATUS_LABELS,
  severity: DEFECT_SEVERITY_LABELS,
  priority: DEFECT_PRIORITY_LABELS,
  casePriority: CASE_PRIORITY_LABELS,
  matrix: MATRIX_CELL_LABELS,
};

/** Colours of a topic / run result (PASS, NOT PASS, IN PROGRESS, NOT STARTED). */
export const TOPIC_JUDGEMENT_TONES: Record<TopicJudgement, Tone> = {
  pass: { fg: '#2B8A3E', bg: '#EBFBEE' },
  not_pass: { fg: '#C92A2A', bg: '#FFF5F5' },
  in_progress: { fg: '#E67700', bg: '#FFF9DB' },
  not_started: { fg: '#495057', bg: '#F1F3F5' },
};

/** Market status of an AC model; the pill also carries an icon, so colour is never the only sign. */
export const CATALOG_MARKET_STATUS_TONES: Record<CatalogMarketStatus, Tone> = {
  new: BLUE,
  current: GRAY,
  discontinued: { ...OUTLINE, dashed: false },
};

/** Label of an SW/EEPROM set; the pill also carries an icon. */
export const CATALOG_SET_LABEL_TONES: Record<CatalogSetLabel, Tone> = {
  develop: TEAL,
  final: GRAY,
};

/** State of a request to change model data; the pill also carries an icon. */
export const CATALOG_PROPOSAL_STATUS_TONES: Record<CatalogProposalStatus, Tone> = {
  waiting: ORANGE,
  approved: GREEN,
  rejected: RED,
  withdrawn: GRAY,
};

/** State of the unit of a run; the pill also carries an icon. */
export const RUN_UNIT_STATE_TONES: Record<RunUnitState, Tone> = {
  not_recorded: OUTLINE,
  unconfirmed: ORANGE,
  waiting: ORANGE,
  rejected: RED,
  withdrawn: GRAY,
  corrected_later: GRAY,
  approved_other: GREEN,
  approved: GREEN,
  known: GREEN,
};

/** Decision of a change point; the pill also carries an icon. */
export const CATALOG_CHANGE_DECISION_TONES: Record<CatalogChangeDecision, Tone> = {
  test_again: VIOLET,
  no_new_test: { ...OUTLINE, dashed: false },
};

/** The five faces of the app support pill (`appSupportFace`). */
export const APP_SUPPORT_TONES: Record<AppSupportFace, Tone> = {
  supported: GREEN,
  planned: BLUE,
  out: ORANGE,
  not_planned: { fg: GRAY.fg, bg: '#FFFFFF', border: '#ADB5BD' },
  not_set: OUTLINE,
};

/** A server feature: live, planned, live in part, switched off, or nothing entered. */
export const SERVER_TONES: Record<ServerTone | 'off', Tone> = {
  live: GREEN,
  planned: BLUE,
  part: GRAY,
  off: { fg: GRAY.fg, bg: '#FFFFFF', border: '#ADB5BD' },
  none: OUTLINE,
};

/** Something of the catalog a person should look at: a question of the import, a model the last file misses. */
export const CATALOG_ATTENTION_TONE: Tone = ORANGE;

/** A retired catalog record: kept, but out of the pick lists. */
export const CATALOG_RETIRED_TONE: Tone = OUTLINE;
