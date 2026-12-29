'use client';

import { Checkbox } from '@/components/ui/checkbox';
import { useT } from '@/lib/i18n';
import { useHand } from './hand-context';
import type { TickScope } from './picks';
import { TICK } from './team-grid';

/** The box of a topic, a sub topic or the whole view. */
export function ScopeBox({ scope, label }: { scope: TickScope; label: string }) {
  const t = useT();
  const { canAssign, ticks } = useHand();
  if (!canAssign) return null;
  return (
    <Checkbox
      data-tick
      className={TICK}
      checked={ticks.box(scope)}
      onCheckedChange={() => void ticks.pressScope(scope)}
      aria-label={label}
      title={t('Space ticks, G goes to Find person')}
    />
  );
}
