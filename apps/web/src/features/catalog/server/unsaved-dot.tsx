import type { ReactNode } from 'react';

/** The blue dot before "Not saved yet" and "3 unsaved changes". */
export function UnsavedDot({ children }: { children: ReactNode }) {
  return (
    <span className="flex items-center gap-2 text-sm whitespace-nowrap">
      <span aria-hidden className="size-2 shrink-0 rounded-full bg-primary" />
      {children}
    </span>
  );
}
