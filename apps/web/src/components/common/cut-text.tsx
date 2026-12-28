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
  return (
    <Tooltip open={open && cut} onOpenChange={setOpen}>
      <TooltipTrigger asChild>
        <span
          ref={ref}
          tabIndex={cut ? 0 : undefined}
          className={cn(
            'block min-w-0 truncate rounded-sm outline-none focus-visible:ring-2 focus-visible:ring-ring',
            className,
          )}
        >
          {children ?? text}
        </span>
      </TooltipTrigger>
      <TooltipContent>{text}</TooltipContent>
    </Tooltip>
  );
}
