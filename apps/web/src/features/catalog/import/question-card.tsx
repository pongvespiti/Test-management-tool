'use client';

import { useId, type ReactNode } from 'react';
import { Card } from '@/components/ui/card';
import { useT } from '@/lib/i18n';
import { cn } from '@/lib/utils';

/** A card with questions: its name and how many of them are answered. */
export function QuestionCard({
  title,
  total,
  open,
  text,
  className,
  children,
}: {
  /** Already translated. */
  title: string;
  total: number;
  open: number;
  text?: string;
  className?: string;
  children: ReactNode;
}) {
  const t = useT();
  const id = useId();
  return (
    <Card role="region" aria-labelledby={id} className={cn('gap-0 px-5 py-4', className)}>
      <div className="flex flex-wrap items-baseline gap-x-3">
        <h2 id={id} className="text-base font-semibold">
          {title}
        </h2>
        <span
          role="status"
          className={cn('text-[13px]', open > 0 ? 'text-warning' : 'text-muted-foreground')}
        >
          {t('{done} of {total} chosen', { done: total - open, total })}
        </span>
      </div>
      {text && <p className="mt-0.5 text-[13px] text-muted-foreground">{text}</p>}
      {children}
    </Card>
  );
}

/** One question of a card, with why its answer is not possible. */
export function QuestionRow({
  name,
  problem,
  children,
}: {
  /** Accessible name, already translated. */
  name: string;
  problem: string | null;
  children: ReactNode;
}) {
  return (
    <li aria-label={name} className="border-t py-3 first:border-t-0 last:pb-1">
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2">{children}</div>
      {problem && (
        <p role="alert" className="mt-1.5 text-sm text-destructive">
          {problem}
        </p>
      )}
    </li>
  );
}
