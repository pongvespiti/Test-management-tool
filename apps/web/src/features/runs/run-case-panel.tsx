'use client';

import type { ComponentProps } from 'react';
import { RunCaseDetailLegacy } from './run-case-detail-legacy';

/**
 * The case panel of the Test run page. The one place that picks the panel from the run's suite:
 * a GUI-test suite (`run.suite.isGuiTest`) keeps the older panel. The normal view for the other
 * suites arrives with the next chunk; until then both kinds still show the older panel.
 */
export function RunCasePanel(props: ComponentProps<typeof RunCaseDetailLegacy>) {
  if (props.run.suite.isGuiTest) return <RunCaseDetailLegacy {...props} />;
  return <RunCaseDetailLegacy {...props} />;
}
