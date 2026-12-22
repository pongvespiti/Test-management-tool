import { RESULT_TONES } from '@/lib/status';

export interface BarSegment {
  key: string;
  value: number;
  color: string;
}

/**
 * Thin horizontal bar of coloured segments with a small gap between them, so two neighbours stay
 * apart for readers who see the colours alike. `rest` is the part not done yet (light grey).
 */
export function SegmentBar({
  segments,
  rest = 0,
  height = 8,
  label,
  title,
}: {
  segments: readonly BarSegment[];
  rest?: number;
  height?: number;
  /** Accessible name; without it the bar is decoration beside its numbers. */
  label?: string;
  title?: string;
}) {
  const shown = segments.filter((s) => s.value > 0);
  return (
    <span
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      title={title}
      className="flex min-w-[40px] flex-1 gap-0.5 overflow-hidden rounded-full"
      style={{ height }}
    >
      {shown.map((s) => (
        <span
          key={s.key}
          data-segment={s.key}
          className="min-w-[3px]"
          style={{ flexGrow: s.value, flexBasis: 0, background: s.color }}
        />
      ))}
      {(rest > 0 || shown.length === 0) && (
        <span
          data-segment="rest"
          className="min-w-[3px]"
          style={{ flexGrow: rest || 1, flexBasis: 0, background: RESULT_TONES.untested.bar }}
        />
      )}
    </span>
  );
}
