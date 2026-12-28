'use client';

import { useId, type ReactNode } from 'react';
import { Label } from '@/components/ui/label';
import { RadioGroupItem } from '@/components/ui/radio-group';
import { cn } from '@/lib/utils';

/** One framed radio button of a `RadioGroup`; its fields open below it when it is chosen. */
export function FramedChoice<T extends string>({
  value,
  chosen,
  title,
  text,
  aside,
  children,
}: {
  value: T;
  chosen: T | null;
  title: ReactNode;
  text: string | null;
  /** Beside the title, once it is chosen. */
  aside?: ReactNode;
  children?: ReactNode;
}) {
  const id = useId();
  const on = chosen === value;
  return (
    <div
      className={cn(
        'rounded-lg border px-4 py-3',
        on && 'border-primary bg-accent/40 ring-1 ring-primary',
      )}
    >
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <Label htmlFor={id} className="flex cursor-pointer items-start gap-3 font-normal">
          <RadioGroupItem
            id={id}
            value={value}
            className="mt-0.5"
            aria-describedby={text === null ? undefined : `${id}-text`}
          />
          <span className="flex min-w-0 flex-col gap-1">
            <span className="text-sm leading-5 font-semibold">{title}</span>
            {text !== null && (
              <span id={`${id}-text`} className="text-[13px] leading-5 text-muted-foreground">
                {text}
              </span>
            )}
          </span>
        </Label>
        {on && aside}
      </div>
      {on && children && <div className="mt-3 pl-7">{children}</div>}
    </div>
  );
}
