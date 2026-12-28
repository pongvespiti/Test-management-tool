import type { CatalogEarlierTestDTO, CatalogTestState } from '@tmt/shared';
import type { TFunction } from '@/lib/i18n';

/** English texts of the states; `one` when the state speaks of one case. */
export const TEST_STATE_TEXTS: Record<CatalogTestState, { one?: string; other: string }> = {
  ng: { other: '{n} NG|cases' },
  in_progress: { other: 'Test in progress' },
  no_result: { one: '1 case without a result', other: '{n} cases without a result' },
  nt: { one: '1 case N/T', other: '{n} cases N/T' },
  ok_cond: { other: '{n} OK with condition|cases' },
  done: { other: 'All cases OK or N/A' },
};

/** It speaks of test cases, never of the functions of the unit. */
export function testStateText({ state, cases }: CatalogEarlierTestDTO, t: TFunction): string {
  const { one, other } = TEST_STATE_TEXTS[state];
  return cases === 1 && one ? t(one) : t(other, { n: cases });
}

export function testedAppText({ appVersion }: CatalogEarlierTestDTO, t: TFunction): string {
  if (!appVersion) return t('No app version');
  return appVersion.testBuild
    ? t('{version} test build', { version: appVersion.name })
    : appVersion.name;
}
