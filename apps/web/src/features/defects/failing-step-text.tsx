import { X } from 'lucide-react';
import { useT } from '@/lib/i18n';
import { cn } from '@/lib/utils';
import { parseStepText } from './failing-step';

/**
 * A steps text as read-only formatted lines: the failing step (marked `[FAILED]` in the stored
 * text) gets a red bar on the left, a light red tint and a "Failed here" chip; the marker itself is
 * not shown. Shared by the defect form and the defect page.
 */
export function FailingStepText({ text, className }: { text: string; className?: string }) {
  const t = useT();
  const lines = parseStepText(text);
  return (
    <div className={cn('flex flex-col text-sm', className)}>
      {lines.map((line, i) =>
        line.text === '' && !line.failed ? (
          <div key={i} aria-hidden className="h-3" />
        ) : line.failed ? (
          <div
            key={i}
            data-failed="true"
            className="-mx-1 flex items-center gap-2 rounded-sm border-l-[3px] border-destructive bg-destructive/5 px-2 py-0.5"
          >
            <span className="min-w-0 flex-1 break-words whitespace-pre-wrap">{line.text}</span>
            <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-destructive/10 px-2 py-0.5 text-xs font-semibold text-destructive">
              <X aria-hidden className="size-3" />
              {t('Failed here')}
            </span>
          </div>
        ) : (
          <div key={i} className="px-1 py-0.5 break-words whitespace-pre-wrap">
            {line.text}
          </div>
        ),
      )}
    </div>
  );
}
