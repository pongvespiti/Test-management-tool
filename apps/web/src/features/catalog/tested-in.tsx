'use client';

import { RUN_UNIT_NAMED_RUNS, type CatalogEarlierTestDTO } from '@tmt/shared';
import { Fragment, useState } from 'react';
import { RichText } from '@/components/common/rich-text';
import { useT } from '@/lib/i18n';
import { RunCode } from './approvals/proposal-parts';
import { runMarkOf } from './run-names';

/** "Tested in RUN-5, RUN-16": a link for those who may open the run; the newest come first. */
export function TestedIn({ tests }: { tests: readonly CatalogEarlierTestDTO[] }) {
  const t = useT();
  const [isOpen, setOpen] = useState(false);
  if (tests.length === 0) return null;
  const more = isOpen ? 0 : tests.length - RUN_UNIT_NAMED_RUNS;
  const shown = more > 0 ? tests.slice(0, RUN_UNIT_NAMED_RUNS) : tests;
  const isTwice = (code: string) => tests.filter((x) => x.runCode === code).length > 1;
  const runs = (
    <>
      {shown.map((test, i) => (
        <Fragment key={test.evidenceNo}>
          {i > 0 && ', '}
          <RunCode evidence={test} />
          {isTwice(test.runCode) && ` (${runMarkOf(test)})`}
        </Fragment>
      ))}
      {more > 0 && (
        <>
          {' '}
          <button
            type="button"
            className="rounded text-primary outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring"
            onClick={() => setOpen(true)}
          >
            {t('and {n} more|runs', { n: more })}
          </button>
        </>
      )}
    </>
  );
  return (
    <span className="mt-1 block [overflow-wrap:anywhere]">
      <RichText text="Tested in {runs}" values={{ runs }} />
    </span>
  );
}
