import type { ReactNode } from 'react';

/** Name and value pairs of a card of the model page. */
export function CardFacts({ children }: { children: ReactNode }) {
  return (
    <dl className="grid grid-cols-[auto_1fr] items-center gap-x-8 gap-y-3 text-sm">{children}</dl>
  );
}

export function CardFact({ name, children }: { name: string; children: ReactNode }) {
  return (
    <>
      <dt className="text-muted-foreground">{name}</dt>
      <dd>{children}</dd>
    </>
  );
}
