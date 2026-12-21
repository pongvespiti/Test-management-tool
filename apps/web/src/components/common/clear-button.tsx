'use client';

import { X } from 'lucide-react';
import { Button, type ButtonProps } from '@/components/ui/button';
import { useT } from '@/lib/i18n';
import { cn } from '@/lib/utils';

/** Small “×” button inside an input, a chip or a banner (clear, remove, dismiss). */
export function ClearButton({
  label,
  className,
  ...props
}: Omit<ButtonProps, 'children' | 'variant' | 'size'> & {
  /** Accessible name. */
  label: string;
}) {
  const t = useT();
  return (
    <Button
      type="button"
      variant="ghost"
      size="icon-sm"
      aria-label={t(label)}
      className={cn('size-6 rounded-sm text-muted-foreground hover:text-foreground', className)}
      {...props}
    >
      <X className="size-3.5" aria-hidden />
    </Button>
  );
}
