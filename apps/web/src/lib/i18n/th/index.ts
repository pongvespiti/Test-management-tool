import { TH_ACCOUNT } from './account';
import { TH_ACCESSIBILITY } from './accessibility';
import { TH_ADMIN } from './admin';
import { TH_CASES } from './cases';
import { TH_CATALOG } from './catalog';
import { TH_CATALOG_APP_SUPPORT } from './catalog-app-support';
import { TH_CATALOG_CHANGE_POINTS } from './catalog-change-points';
import { TH_CATALOG_COMPARE_FUNCTIONS } from './catalog-compare-functions';
import { TH_CATALOG_COMPARE_UNITS } from './catalog-compare-units';
import { TH_CATALOG_IMPORT } from './catalog-import';
import { TH_CATALOG_PROPOSALS } from './catalog-proposals';
import { TH_CATALOG_SERVER } from './catalog-server';
import { TH_CATALOG_TESTS } from './catalog-tests';
import { TH_CASE_SETS } from './case-sets';
import { TH_COMMON } from './common';
import { TH_COUNTS } from './counts';
import { TH_CONFIRM } from './confirm';
import { TH_DASHBOARD } from './dashboard';
import { TH_DEFECTS } from './defects';
import { TH_FRAGMENTS } from './fragments';
import { TH_IMPORT } from './import';
import { TH_LABELS } from './labels';
import { TH_LIBRARY } from './library';
import { TH_LISTS } from './lists';
import { TH_PLANS } from './plans';
import { TH_REPORTS } from './reports';
import { TH_RUN_FRAME } from './run-frame';
import { TH_RUN_UNIT } from './run-unit';
import { TH_RUNS } from './runs';
import { TH_SETTINGS } from './settings';
import { TH_SHELL } from './shell';
import { TH_TEAM } from './team';
import { TH_THAI_PAGES } from './thai-pages';
import { TH_TOASTS } from './toasts';
import { TH_UNSENT } from './unsent';
import { TH_WORKSPACE } from './workspace';

/** The Thai wording, in one file per area. English is the source text and the key. */
export const TH_PARTS: readonly Readonly<Record<string, string>>[] = [
  TH_SHELL,
  TH_COMMON,
  TH_CONFIRM,
  TH_COUNTS,
  TH_UNSENT,
  TH_ACCOUNT,
  TH_ACCESSIBILITY,
  TH_ADMIN,
  TH_CASES,
  TH_CASE_SETS,
  TH_CATALOG,
  TH_CATALOG_APP_SUPPORT,
  TH_CATALOG_CHANGE_POINTS,
  TH_CATALOG_COMPARE_FUNCTIONS,
  TH_CATALOG_COMPARE_UNITS,
  TH_CATALOG_IMPORT,
  TH_CATALOG_PROPOSALS,
  TH_CATALOG_SERVER,
  TH_CATALOG_TESTS,
  TH_DASHBOARD,
  TH_DEFECTS,
  TH_FRAGMENTS,
  TH_IMPORT,
  TH_LABELS,
  TH_LIBRARY,
  TH_LISTS,
  TH_PLANS,
  TH_REPORTS,
  TH_RUN_FRAME,
  TH_RUN_UNIT,
  TH_RUNS,
  TH_SETTINGS,
  TH_TEAM,
  TH_THAI_PAGES,
  TH_TOASTS,
  TH_WORKSPACE,
];

export { TH_NOUNS } from './nouns';

export const TH: Readonly<Record<string, string>> = Object.assign({}, ...TH_PARTS);
