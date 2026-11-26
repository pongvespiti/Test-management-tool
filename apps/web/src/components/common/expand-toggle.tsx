'use client';

import { ChevronDown, ChevronRight } from 'lucide-react';
import { Button, type ButtonProps } from '@/components/ui/button';
import { cn } from '@/lib/utils';

/** Chevron button that opens and closes a row, a tree node or a section. */
export function ExpandToggle({
  open,
  label,
  className,
  ...props
}: Omit<ButtonProps, 'children' | 'variant' | 'size'> & {
  open: boolean;
  /** Accessible name, e.g. “Expand Compressor”. */
  label: string;
}) {
  const Icon = open ? ChevronDown : ChevronRight;
  return (
    <Button
      type="button"
      variant="ghost"
      size="icon-sm"
      aria-label={label}
      aria-expanded={open}
      className={cn('size-6 flex-none rounded text-muted-foreground', className)}
      {...props}
    >
      <Icon className="size-4" aria-hidden />
    </Button>
  );
}
