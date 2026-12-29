'use client';

import type { ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { useT } from '@/lib/i18n';
import { useUndoOffer } from './undo-offer';

export interface BarMessage {
  key: string;
  node: ReactNode;
}

/**
 * The one message line of the bar: the first message (they come most urgent first), "+n" for the
 * others, and beside whatever is shown the Undo button while it is offered.
 */
export function MessageLine({ messages }: { messages: BarMessage[] }) {
  const t = useT();
  const undo = useUndoOffer()?.current ?? null;
  const [first, ...rest] = messages;
  if (!first && !undo) return null;
  return (
    <div data-bar-message className="flex min-w-0 items-center gap-2">
      <div className="min-w-0 flex-1">
        {first ? first.node : <p className="truncate text-sm">{undo?.message}</p>}
      </div>
      {rest.length > 0 && (
        <Popover>
          <PopoverTrigger asChild>
            <Button
              type="button"
              size="sm"
              variant="outline"
              aria-label={t('{count} more messages', { count: rest.length })}
            >
              +{rest.length}
            </Button>
          </PopoverTrigger>
          <PopoverContent side="top" align="end" className="w-[min(520px,90vw)]">
            <div className="flex flex-col gap-2">
              {rest.map((m) => (
                <div key={m.key}>{m.node}</div>
              ))}
            </div>
          </PopoverContent>
        </Popover>
      )}
      {undo && (
        <Button
          type="button"
          size="sm"
          variant="secondary"
          onClick={() => {
            undo.onUndo();
          }}
        >
          {t('Undo|result')}
        </Button>
      )}
    </div>
  );
}
