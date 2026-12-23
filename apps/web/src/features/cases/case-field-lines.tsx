import type { FieldDef, TestCaseDTO } from '@tmt/shared';
import type { CSSProperties } from 'react';
import { cn } from '@/lib/utils';

/**
 * The custom fields of a case under its title, in two columns up to the right edge of the row. One
 * line each: a long value is cut (whole in the tooltip and in the detail panel).
 */
export function CaseFieldLines({
  fields,
  values,
  held,
}: {
  fields: readonly FieldDef[];
  values: TestCaseDTO['custom'];
  /** Where the lines stay while the table scrolls sideways under a pinned title. */
  held?: CSSProperties;
}) {
  return (
    <dl
      style={held}
      className={cn(
        'grid grid-cols-2 gap-x-5 gap-y-px text-[12.5px] leading-[18px]',
        held && 'sticky',
      )}
    >
      {fields.map((f) => {
        const value = values[f.key];
        return (
          <div
            key={f.key}
            className="min-w-0 truncate only:col-span-2"
            title={value ? `${f.label}: ${value}` : undefined}
          >
            <dt className="mr-1 inline text-muted-foreground">{f.label}:</dt>
            <dd className="inline">{value || '—'}</dd>
          </div>
        );
      })}
    </dl>
  );
}
