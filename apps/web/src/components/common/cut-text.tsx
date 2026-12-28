'use client';

import { useRef, useState, type ReactNode } from 'react';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { useIsCut } from '@/hooks/use-is-cut';
import { cn } from '@/lib/utils';

/**
 * Text on one line. When it does not fit, the whole text is in a tooltip that opens on hover and on
 * keyboard focus; text that fits is no stop for the Tab key.
 */
export function CutText({
  text,
  children,
  className,
}: {
  /** The whole text, for the tooltip. */
  text: string;
  /** What is shown on the line, when it is more than the plain text. */
  children?: ReactNode;
  className?: string;
}) {
  const ref = useRef<HTMLSpanElement>(null);
  const cut = useIsCut(ref, text);
  const [open, setOpen] = useState(false);
  /** The keyboard focus is on the text: only leaving it or Escape closes the tooltip. */
  const held = useRef(false);
  const release = () => {
    held.current = false;
  };
  return (
    // Tab to a text outside the screen scrolls the page to it, and a scroll closes a tooltip.
    <Tooltip open={open && cut} onOpenChange={(next) => (next || !held.current) && setOpen(next)}>
      <TooltipTrigger asChild>
        <span
          ref={ref}
          tabIndex={cut ? 0 : undefined}
          onFocus={(e) => {
            held.current = e.currentTarget.matches(':focus-visible');
          }}
          onBlur={release}
          className={cn(
            'block min-w-0 truncate rounded-sm outline-none focus-visible:ring-2 focus-visible:ring-ring',
            className,
          )}
        >
          {children ?? text}
        </span>
      </TooltipTrigger>
      <TooltipContent onEscapeKeyDown={release}>{text}</TooltipContent>
    </Tooltip>
  );
}
