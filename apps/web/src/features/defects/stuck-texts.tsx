'use client';

import { formatNumber } from '@/lib/format';
import { useT } from '@/lib/i18n';

/** "2 defects stuck more than 3 days": the count line while the Stuck view is on. */
export function StuckCountLine({ count, days }: { count: number; days: number }) {
  const t = useT();
  const values = { n: formatNumber(count), days };
  return count === 1
    ? t('1 defect stuck more than {days} days', values)
    : t('{n} defects stuck more than {days} days', values);
}

/** What the Stuck view keeps, under the queue while it is on. */
export function StuckFootnote({ days }: { days: number }) {
  const t = useT();
  return (
    <p className="border-t px-4 py-3 text-[13px] text-muted-foreground">
      {t(
        'The quick view “Stuck > {n} days” keeps only defects open longer than {n} days (days set in project settings); Closed and Rejected never count.',
        { n: days },
      )}
    </p>
  );
}
