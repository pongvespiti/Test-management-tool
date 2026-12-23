import type { CatalogControlPath } from '@tmt/shared';
import type { TFunction } from '@/lib/i18n';

interface PathTexts {
  /** Button that shows this path, with its number of differences. */
  toggle: (differences: number) => string;
  /** After the counts of the last lines. */
  counted: string;
  /** Title in place of the rows. */
  none: string;
  /** "2 differences via app." */
  found: (differences: number) => string;
  /** Button that leads to the differences of this path. */
  show: string;
}

/** What Compare functions says of each control path. */
export const pathTexts = (t: TFunction): Record<CatalogControlPath, PathTexts> => ({
  app: {
    toggle: (n) => t('Via app ({n})', { n }),
    counted: t('Counted by spec, via app.'),
    none: t('No difference via app'),
    found: (n) => (n === 1 ? t('1 difference via app.') : t('{n} differences via app.', { n })),
    show: t('Show via app'),
  },
  remote: {
    toggle: (n) => t('Via remote ({n})', { n }),
    counted: t('Counted by spec, via remote.'),
    none: t('No difference via remote'),
    found: (n) =>
      n === 1 ? t('1 difference via remote.') : t('{n} differences via remote.', { n }),
    show: t('Show via remote'),
  },
});
