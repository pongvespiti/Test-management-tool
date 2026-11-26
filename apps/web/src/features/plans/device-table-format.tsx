import { envKey, type DeviceLibrary, type DeviceTable } from '@tmt/shared';
import { cn } from '@/lib/utils';

/** Dot colours when the library type has none; the same value always gets the same one. */
const DOT_COLORS = ['#3B82F6', '#14B8A6', '#F59E0B', '#8B5CF6', '#EC4899', '#64748B'] as const;

const VERSION = /^v?\d+(\.\d+)*$/;
const RESOLUTION = /^(\d+)\s*[x×]\s*(\d+)$/i;

/** The colour of a value's dot: the library value's colour, else its type's, else automatic. */
export function dotColor(table: DeviceTable, library: DeviceLibrary, col: number, value: string) {
  const typeId = table.columns[col]?.typeId;
  const item = library.items.find((i) => i.typeId === typeId && envKey(i.value) === envKey(value));
  const own = item?.color || library.types.find((t) => t.id === typeId)?.color;
  if (own) return own;
  let hash = 0;
  for (const ch of envKey(value)) hash = (hash * 31 + ch.charCodeAt(0)) >>> 0;
  return DOT_COLORS[hash % DOT_COLORS.length]!;
}

/** A small round colour dot. */
export function Dot({ color, className }: { color: string; className?: string }) {
  return (
    <span
      aria-hidden
      className={cn('inline-block size-2 shrink-0 rounded-full', className)}
      style={{ backgroundColor: color }}
    />
  );
}

const PILL = 'rounded-md bg-muted px-1.5 py-px font-mono text-[10px] leading-tight';

/**
 * A cell value as the screen shows it: versions (1.2.3, 3.1.0 → 3.2.0) in a monospace pill,
 * resolutions as monospace text with spaced ×, anything else as is.
 */
export function CellValue({ value, hint }: { value: string; hint?: string }) {
  const parts = value.split(/\s*(?:→|->)\s*/);
  if (parts.length > 1 && parts.every((p) => VERSION.test(p)))
    return (
      <span className="inline-flex items-center gap-1">
        {parts.map((p, i) => (
          <span key={i} className="inline-flex items-center gap-1">
            {i > 0 && <span aria-hidden>→</span>}
            <span className={PILL}>{p}</span>
          </span>
        ))}
      </span>
    );
  if (VERSION.test(value)) return <span className={PILL}>{value}</span>;
  const size = RESOLUTION.exec(value);
  if (size) return <span className="font-mono text-[11px]">{spacedSize(value)}</span>;
  return (
    <>
      {value}
      {hint && <span className="ml-1 text-[10px] font-normal text-muted-foreground">{hint}</span>}
    </>
  );
}

/** "500x837" → "500 × 837" (anything else unchanged). */
export function spacedSize(value: string): string {
  const size = RESOLUTION.exec(value);
  return size ? `${size[1]} × ${size[2]}` : value;
}
