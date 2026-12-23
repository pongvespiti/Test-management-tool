'use client';

import { useCallback, type Ref } from 'react';
import type * as React from 'react';
import { ScrollEdges } from '@/components/common/scroll-edges';
import { STICKY_HEAD, useStickyHead } from '@/components/common/use-sticky-head';
import { cn } from '@/lib/utils';

function Table({
  className,
  containerClassName,
  stickyHead = false,
  keepRowInView = false,
  ref,
  ...props
}: React.ComponentProps<'table'> & {
  /** For the scrolling box, e.g. a height with a sticky `TableHeader`. */
  containerClassName?: string;
  /** From `lg` up the `TableHeader` stays in view while the rows scroll (`useStickyHead`). */
  stickyHead?: boolean;
  /** With `stickyHead`: the same row stays in view when the table outgrows its box or fits again. */
  keepRowInView?: boolean;
}) {
  const [attach, mode] = useStickyHead(stickyHead, keepRowInView);
  const setRef = useCallback(
    (node: HTMLTableElement | null) => {
      attach(node);
      return assignRef(ref, node);
    },
    [attach, ref],
  );
  return (
    // A wide table scrolls sideways inside its container; ScrollEdges fades the edge that still
    // has columns behind it so the table does not look cut off.
    <ScrollEdges>
      <div
        data-slot="table-container"
        className={cn(
          'relative w-full overflow-x-auto',
          mode && STICKY_HEAD[mode],
          containerClassName,
        )}
      >
        <table
          ref={setRef}
          data-slot="table"
          className={cn('w-full caption-bottom text-sm', className)}
          {...props}
        />
      </div>
    </ScrollEdges>
  );
}

function assignRef<T>(ref: Ref<T> | undefined, node: T | null) {
  if (typeof ref === 'function') return ref(node);
  if (ref) ref.current = node;
}

function TableHeader({ className, ...props }: React.ComponentProps<'thead'>) {
  return (
    <thead
      data-slot="table-header"
      className={cn('bg-muted [&_tr]:border-b', className)}
      {...props}
    />
  );
}

function TableBody({ className, ...props }: React.ComponentProps<'tbody'>) {
  return (
    <tbody
      data-slot="table-body"
      className={cn('[&_tr:last-child]:border-0', className)}
      {...props}
    />
  );
}

function TableFooter({ className, ...props }: React.ComponentProps<'tfoot'>) {
  return (
    <tfoot
      data-slot="table-footer"
      className={cn('border-t bg-muted/50 font-medium [&>tr]:last:border-b-0', className)}
      {...props}
    />
  );
}

function TableRow({ className, ...props }: React.ComponentProps<'tr'>) {
  return (
    <tr
      data-slot="table-row"
      className={cn(
        'border-b transition-colors hover:bg-sidebar data-[state=selected]:bg-accent',
        className,
      )}
      {...props}
    />
  );
}

function TableHead({ className, ...props }: React.ComponentProps<'th'>) {
  return (
    <th
      data-slot="table-head"
      className={cn(
        'h-11 px-4 text-left align-middle whitespace-nowrap [&:has([role=checkbox])]:pr-0 [&:not([scope=row])]:text-[11px] [&:not([scope=row])]:font-semibold [&:not([scope=row])]:tracking-[0.06em] [&:not([scope=row])]:text-muted-foreground [&:not([scope=row])]:uppercase',
        className,
      )}
      {...props}
    />
  );
}

function TableCell({ className, ...props }: React.ComponentProps<'td'>) {
  return (
    <td
      data-slot="table-cell"
      className={cn('px-4 py-2.5 align-middle [&:has([role=checkbox])]:pr-0', className)}
      {...props}
    />
  );
}

function TableCaption({ className, ...props }: React.ComponentProps<'caption'>) {
  return (
    <caption
      data-slot="table-caption"
      className={cn('mt-4 text-sm text-muted-foreground', className)}
      {...props}
    />
  );
}

export { Table, TableBody, TableCaption, TableCell, TableFooter, TableHead, TableHeader, TableRow };
