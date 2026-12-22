'use client';

import type { CatalogFunctionRefDTO } from '@tmt/shared';
import { useLocale } from '@/lib/i18n';

/**
 * Name of a unit function: the English one, in the Thai app with the Thai one beside it. The one
 * place a function name is drawn.
 */
export function FunctionName({
  fn,
  withThai = true,
}: {
  fn: Pick<CatalogFunctionRefDTO, 'name' | 'nameTh'>;
  /** False where there is no room for two names (the columns of the matrix). */
  withThai?: boolean;
}) {
  const { locale } = useLocale();
  return (
    <>
      <span lang="en">{fn.name}</span>
      {withThai && locale === 'th' && fn.nameTh && (
        <>
          {' '}
          <span lang="th" className="font-normal text-muted-foreground">
            {fn.nameTh}
          </span>
        </>
      )}
    </>
  );
}
