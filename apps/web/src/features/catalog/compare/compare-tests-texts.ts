import type { CatalogEarlierTestDTO } from '@tmt/shared';
import type { TFunction } from '@/lib/i18n';

/** It speaks of test cases, never of the functions of the unit. */
export function testStateText({ state, cases }: CatalogEarlierTestDTO, t: TFunction): string {
  const n = cases;
  switch (state) {
    case 'ng':
      return t('{n} NG|cases', { n });
    case 'in_progress':
      return t('Test in progress');
    case 'no_result':
      return n === 1 ? t('1 case without a result') : t('{n} cases without a result', { n });
    case 'nt':
      return n === 1 ? t('1 case N/T') : t('{n} cases N/T', { n });
    case 'ok_cond':
      return t('{n} OK with condition|cases', { n });
    case 'done':
      return t('All cases OK or N/A');
  }
}

export function testedAppText({ appVersion }: CatalogEarlierTestDTO, t: TFunction): string {
  if (!appVersion) return t('No app version');
  return appVersion.testBuild
    ? t('{version} test build', { version: appVersion.name })
    : appVersion.name;
}
