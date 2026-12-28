'use client';

import type { CatalogControlPath, CatalogSpecComparison } from '@tmt/shared';
import { useT } from '@/lib/i18n';
import type { SpecComparisons } from './compare-functions-model';
import { pathTexts } from './compare-functions-texts';

/** The last lines of the table: the chosen control path, then App and Remote together. */
export function CompareFunctionsSummary({
  comparisons,
  path,
  withServer,
}: {
  comparisons: SpecComparisons;
  path: CatalogControlPath;
  /** The table has server features too, which these lines do not count. */
  withServer: boolean;
}) {
  const t = useT();
  return (
    <div className="flex flex-col gap-1.5 px-5 py-4 text-sm">
      <p>
        <Counts comparison={comparisons[path]} />{' '}
        <span className="text-muted-foreground">
          {pathTexts(t)[path].counted}
          {withServer && ` ${t('Server features are not in this count.')}`}
        </span>
      </p>
      <p>
        <span>{t('App and Remote together:')}</span> <Counts comparison={comparisons.both} />
      </p>
    </div>
  );
}

/** "Same in 35 of 37  2 differ, 0 cannot be compared." */
function Counts({ comparison: { counts, total } }: { comparison: CatalogSpecComparison }) {
  const t = useT();
  const differ = counts.different === 1 ? t('1 differs') : t('{n} differ', { n: counts.different });
  return (
    <>
      <b className="mr-1.5 font-semibold">
        {t('Same in {n} of {total}', { n: counts.same, total })}
      </b>{' '}
      <span className="text-muted-foreground">
        {t('{differ}, {n} cannot be compared.', { differ, n: counts.unknown })}
      </span>
    </>
  );
}
