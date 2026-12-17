import { cn } from '@/lib/utils';
import { CaseText } from './case-text';

/**
 * Test texts (procedure, expected result …) keep their line breaks. With `rich`, http(s) links are
 * clickable and lines that start with "- " become a check list (the Test run page).
 */
export function MultilineText({
  value,
  empty = '—',
  className,
  rich = false,
}: {
  value: string | null | undefined;
  empty?: string;
  className?: string;
  rich?: boolean;
}) {
  if (!value) return <p className={cn('text-sm text-muted-foreground', className)}>{empty}</p>;
  if (rich) return <CaseText value={value} className={className} />;
  return <p className={cn('text-sm whitespace-multiline', className)}>{value}</p>;
}
