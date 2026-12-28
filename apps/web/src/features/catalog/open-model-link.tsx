'use client';

import { ExternalLink } from 'lucide-react';
import Link from 'next/link';
import { useT } from '@/lib/i18n';

/** "Open on the ACU**X page" in a panel of the matrix. */
export function OpenModelLink({
  href,
  code,
  onLeave,
}: {
  href: string;
  /** Of the model. */
  code: string;
  /** The link was pressed. */
  onLeave: () => void;
}) {
  const t = useT();
  return (
    <Link
      href={href}
      onClick={onLeave}
      className="inline-flex min-h-6 items-center gap-2 self-start rounded text-sm font-medium text-primary outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring"
    >
      <ExternalLink aria-hidden className="size-4" />
      {t('Open on the {code} page', { code })}
    </Link>
  );
}
