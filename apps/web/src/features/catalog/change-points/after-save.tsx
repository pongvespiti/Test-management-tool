'use client';

import { CATALOG_CONTROL_PATHS, changePointEffect } from '@tmt/shared';
import { CircleCheck, Cpu, RotateCcw } from 'lucide-react';
import { useT } from '@/lib/i18n';
import type { ReviewForm } from './review-form';
import { AGAIN_TEXTS, testAgainNames } from './review-texts';
import type { Review } from './use-review';

const LINE = 'flex items-start gap-2.5';
const ICON = 'mt-0.5 size-4 flex-none text-muted-foreground';

/** "After you save": what has to be tested again by path, and what stays as it is. */
export function AfterSave({
  form,
  functions = [],
}: {
  form: ReviewForm;
  functions: Review['functions'];
}) {
  const t = useT();
  const { counts, testAgain } = changePointEffect(form.points);
  const again = CATALOG_CONTROL_PATHS.filter((path) => testAgain[path].length > 0);
  const decided =
    form.nothingChanged ||
    (form.points.length > 0 && form.points.every((p) => p.decision !== null));
  return (
    <section className="rounded-lg bg-secondary px-4 py-3.5 text-sm" aria-live="polite">
      <h3 className="mb-2 font-semibold">{t('After you save')}</h3>
      <ul className="flex flex-col gap-2">
        {again.map((path) => (
          <li key={path} className={LINE}>
            <RotateCcw aria-hidden className={ICON} />
            <span className="min-w-0 [overflow-wrap:anywhere]">
              {t(AGAIN_TEXTS[path], {
                names: testAgainNames(testAgain[path], form.points, functions).join(', '),
              })}
            </span>
          </li>
        ))}
        {decided && counts.test_again === 0 && (
          <li className={LINE}>
            <CircleCheck aria-hidden className={ICON} />
            {t('Nothing has to be tested again.')}
          </li>
        )}
        <li className={LINE}>
          <Cpu aria-hidden className={ICON} />
          {t('The four IDs, the start date and the spec stay as they are.')}
        </li>
      </ul>
    </section>
  );
}
