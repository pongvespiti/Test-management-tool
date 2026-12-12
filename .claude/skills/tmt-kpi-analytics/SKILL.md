---
name: tmt-kpi-analytics
description: Use when adding or changing TMT reports, dashboards, metrics, traceability views, report periods or charts.
---

# TMT KPI and analytics

## Where things live

- API: `apps/api/src/modules/reports`, `dashboard`, `my-work`; pure metric logic in
  `packages/shared/src/logic/` (`metrics.ts`, `matrix.ts`, `topic-summary.ts`) with tests.
- Web: `apps/web/src/features/reports`, `dashboard`; charts with recharts.
- Reports are derived from history, not stored aggregates (ADR-009).

## Rules

- Period choices and defaults come from env (`REPORT_PERIOD_DAYS`, `REPORT_DEFAULT_DAYS`, validated
  at start-up) and reach the web through `OptionsDTO`. No hard-coded period lists in the web.
- Report dates print in `REPORT_TIMEZONE` (IANA name).
- Put calculations in shared pure functions so API and web agree and tests are cheap.
- Saved views: `SavedView` (private or `shared`) currently serves the summary report only;
  extending views elsewhere needs the owner's decision.
- Show exact definitions of any new KPI (numerator, denominator, which statuses count) in the
  spec and in the page help (i) text. Do not invent executive KPIs that were not requested.
