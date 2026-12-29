'use client';

import { Undo2 } from 'lucide-react';
import type { Ref } from 'react';
import { Button } from '@/components/ui/button';
import { formatNumber } from '@/lib/format';
import { useT } from '@/lib/i18n';
import { cn } from '@/lib/utils';
import type { NoticeText } from './notice-text';
import { TOUCH } from './team-grid';
import type { Handouts } from './use-handouts';

/** What the last hand-out did, with Undo and Try again. It stays until the view changes. */
export function HandoutNotice({
  text,
  handouts,
  undoRef,
  onUndo,
}: {
  text: NoticeText;
  handouts: Handouts;
  undoRef: Ref<HTMLButtonElement>;
  onUndo: () => void;
}) {
  const t = useT();
  if (!text.visible) return null;
  const trouble = text.problem !== '' || text.lines.length > 0;
  const busy = handouts.progress !== null;
  return (
    <div
      className={cn(
        'm-3 rounded-lg border p-3 text-[13px]',
        trouble ? 'border-warning/40 bg-warning/10' : 'border-success/40 bg-success/10',
      )}
    >
      <p className="font-medium">{text.headline}</p>
      {text.lines.length > 0 && (
        <ul className="mt-1 max-h-40 list-disc overflow-y-auto pl-4">
          {text.lines.map((line) => (
            <li key={line}>{line}</li>
          ))}
        </ul>
      )}
      {text.problem && <p className="mt-1">{text.problem}</p>}
      <div className="mt-2 flex flex-wrap gap-2 empty:hidden">
        {handouts.failed && (
          <Button size="sm" className={TOUCH} disabled={busy} onClick={() => void handouts.retry()}>
            {t('Try again')}
          </Button>
        )}
        {handouts.latestUndo.length > 0 && (
          <Button
            ref={undoRef}
            size="sm"
            variant="outline"
            className={TOUCH}
            disabled={busy}
            onClick={onUndo}
            title={t('Ctrl+Z (Cmd+Z) also undoes')}
          >
            <Undo2 aria-hidden />
            {t('Undo all {count}', { count: formatNumber(handouts.latestUndo.length) })}
          </Button>
        )}
      </div>
    </div>
  );
}
