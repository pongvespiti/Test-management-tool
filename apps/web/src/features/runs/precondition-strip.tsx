'use client';

import type { ReactNode } from 'react';
import { MultilineText } from '@/components/common/multiline-text';
import { useT } from '@/lib/i18n';
import { FieldLabel } from './run-ui';

/**
 * The precondition of the case in a strip. `aside` is the room at its right for the reference
 * pictures (chunk 4 of the Run page plan); the strip is drawn when there is a text or an aside.
 */
export function PreconditionStrip({
  precondition,
  aside,
}: {
  precondition: string | null;
  aside?: ReactNode;
}) {
  const t = useT();
  if (!precondition && !aside) return null;
  return (
    <section className="flex flex-col gap-1.5">
      <FieldLabel>{t('Precondition')}</FieldLabel>
      <div className="flex flex-col items-stretch rounded-lg border border-[#edf0f2] bg-[#f8f9fa] sm:flex-row">
        <div className="min-w-0 flex-1 px-3 py-2.5">
          <MultilineText value={precondition} empty="—" rich />
        </div>
        {aside && (
          <div className="flex items-center border-t px-3 py-2 sm:border-t-0 sm:border-l">
            {aside}
          </div>
        )}
      </div>
    </section>
  );
}
