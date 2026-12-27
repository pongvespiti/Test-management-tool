import type {
  CatalogHistoryEntryDTO,
  CatalogHistoryGroup,
  CatalogHistoryPoint,
  CatalogSetLabel,
} from '@tmt/shared';
import type { TFunction } from '@/lib/i18n';
import { countsText } from './review-texts';

/** True for Change to Final, an edit of the change points and Back to Develop. */
export const isReviewEntry = ({ entityType }: Pick<CatalogHistoryEntryDTO, 'entityType'>) =>
  entityType === 'configuration';

/**
 * The one change a saved operation made to a set, with every class it stands for: there is a row
 * per class, and all of them say the same. Null for any other operation.
 */
export function reviewOf({ entries }: CatalogHistoryGroup): CatalogHistoryEntryDTO | null {
  const [first] = entries;
  const one = entries.every(
    (e) => isReviewEntry(e) && e.entityId === first!.entityId && e.action === first!.action,
  );
  return one ? first! : null;
}

/** "Class 25", "Classes 25, 35", or the set itself when no class ever used it. */
export function reviewSubject(entries: readonly CatalogHistoryEntryDTO[], t: TFunction): string {
  const sizes = [...new Set(entries.flatMap((e) => e.size ?? []))].sort((a, b) => a - b);
  if (sizes.length === 0) return t('SW/EEPROM set');
  return sizes.length === 1
    ? t('Class {size}', { size: sizes[0]! })
    : t('Classes {sizes}', { sizes: sizes.join(', ') });
}

export interface ReviewSide {
  /** Null when the change leaves the label as it was. */
  label: CatalogSetLabel | null;
  /** The points to show; null = the set has no review on this side. */
  points: CatalogHistoryPoint[] | null;
  /** Points of an edit that stand on both sides and are left out. */
  same: number;
}

/** One side of the change; an edit gives only the points that differ. */
export function reviewSide(entry: CatalogHistoryEntryDTO, side: 'before' | 'after'): ReviewSide {
  const [own, other] =
    side === 'before' ? [entry.before, entry.after] : [entry.after, entry.before];
  const points = own?.points ?? null;
  // Used again, a set may keep the word of its label while its review goes: show both.
  const again = entry.action === 'recorded' || entry.action === 'corrected';
  const told = again || own?.label !== other?.label;
  const label = told ? (own?.label ?? null) : null;
  if (entry.action !== 'points_changed' || !points) return { label, points, same: 0 };
  const rest = (other?.points ?? []).map(pointKey);
  const differing = points.filter((point) => {
    const at = rest.indexOf(pointKey(point));
    if (at >= 0) rest.splice(at, 1);
    return at < 0;
  });
  return { label, points: differing, same: points.length - differing.length };
}

const pointKey = ({ text, decision, reason, functions }: CatalogHistoryPoint) =>
  JSON.stringify([
    text,
    decision,
    reason,
    functions.map((f) => [f.functionId, f.name, f.controlPaths]),
  ]);

/** The Reason column: what was typed, and for Change to Final the decisions in numbers. */
export function reviewReason(entry: CatalogHistoryEntryDTO, t: TFunction): string | null {
  if (entry.action !== 'finalised') return entry.reason;
  const points = entry.after?.points ?? [];
  const again = points.filter((p) => p.decision === 'test_again').length;
  return countsText({ test_again: again, no_new_test: points.length - again }, t);
}
