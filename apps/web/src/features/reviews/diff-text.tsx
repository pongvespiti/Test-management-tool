import { cn } from '@/lib/utils';
import type { DiffPart } from './reviews-model';

/** Which version a text belongs to: `was` hides what was added, `now` hides what was dropped. */
export type DiffSide = 'was' | 'now' | 'both';

/** Words of a text with the differences marked: dropped = struck through red, added = green. */
export function DiffText({
  parts,
  side = 'both',
}: {
  parts: readonly DiffPart[];
  side?: DiffSide;
}) {
  return (
    <>
      {parts.map((p, i) => {
        if (p.kind === 'same') return <span key={i}>{p.text}</span>;
        if (p.kind === 'added' && side === 'was') return null;
        if (p.kind === 'removed' && side === 'now') return null;
        return (
          <span
            key={i}
            className={cn(
              'rounded px-0.5',
              p.kind === 'removed'
                ? 'bg-destructive/10 text-destructive line-through'
                : 'bg-success/15 text-foreground',
            )}
          >
            {p.text}
          </span>
        );
      })}
    </>
  );
}
