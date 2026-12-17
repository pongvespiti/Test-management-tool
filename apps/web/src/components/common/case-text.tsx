'use client';

import { useId, useState } from 'react';
import { Checkbox } from '@/components/ui/checkbox';
import { parseCaseText, type TextPart } from '@/lib/case-text';
import { cn } from '@/lib/utils';

export function TextParts({ parts }: { parts: TextPart[] }) {
  return parts.map((p, i) =>
    p.kind === 'link' ? (
      <a
        key={i}
        href={p.href}
        target="_blank"
        rel="noopener noreferrer"
        className="text-primary [overflow-wrap:anywhere] underline-offset-2 hover:underline"
      >
        {p.text}
      </a>
    ) : (
      <span key={i}>{p.text}</span>
    ),
  );
}

/** One line of a check list; the tick is a reading aid of this browser tab, it is not saved. */
function CheckItem({ parts }: { parts: TextPart[] }) {
  const id = useId();
  const [done, setDone] = useState(false);
  return (
    <li className="flex items-start gap-2">
      <Checkbox
        id={id}
        checked={done}
        onCheckedChange={(v) => setDone(v === true)}
        className="mt-[3px]"
      />
      {/* A link inside the label opens its page; the tick box is not toggled by the click. */}
      <label
        htmlFor={id}
        className={cn('min-w-0 text-sm', done && 'text-muted-foreground line-through')}
      >
        <TextParts parts={parts} />
      </label>
    </li>
  );
}

/** A case text with clickable http(s) links and "- " lines as a check list. */
export function CaseText({ value, className }: { value: string; className?: string }) {
  return (
    <div className={cn('flex flex-col gap-1.5', className)}>
      {parseCaseText(value).map((b, i) =>
        b.kind === 'paragraph' ? (
          <p key={i} className="m-0 text-sm whitespace-multiline">
            <TextParts parts={b.parts} />
          </p>
        ) : (
          <ul key={i} className="m-0 flex list-none flex-col gap-1 p-0">
            {b.items.map((parts, j) => (
              <CheckItem key={j} parts={parts} />
            ))}
          </ul>
        ),
      )}
    </div>
  );
}
