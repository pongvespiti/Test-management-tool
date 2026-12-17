'use client';

import { RunCaseDetail } from './run-case-detail';
import { RunCaseDetailLegacy } from './run-case-detail-legacy';
import type { RunCasePanelProps } from './run-case-panel-props';

/**
 * The case panel of the Test run page. The one place that picks the panel from the run's suite:
 * a GUI-test suite (`run.suite.isGuiTest`) keeps the older panel, the others get the normal view.
 */
export function RunCasePanel(props: RunCasePanelProps) {
  if (props.run.suite.isGuiTest) return <RunCaseDetailLegacy {...props} />;
  return <RunCaseDetail {...props} />;
}
