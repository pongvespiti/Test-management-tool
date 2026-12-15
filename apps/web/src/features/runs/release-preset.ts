import type { ReleaseDTO } from '@tmt/shared';
import type { DatePreset } from '@/components/common/date-range-menu';
import { toDateOnly } from '@/components/common/date-input';

/** "This release (v1.0)": the dates of the release that runs today, when it has both dates. */
export function todayReleasePreset(
  releases: readonly ReleaseDTO[],
  now: Date = new Date(),
): DatePreset | null {
  const today = toDateOnly(now)!;
  const current = releases.find(
    (r) => r.startDate && r.endDate && r.startDate <= today && today <= r.endDate,
  );
  if (!current?.startDate || !current.endDate) return null;
  return {
    label: 'This release ({name})',
    values: { name: current.name },
    range: { from: current.startDate, to: current.endDate },
  };
}
