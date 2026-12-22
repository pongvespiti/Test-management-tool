'use client';

import type { CatalogImportIdsDTO } from '@tmt/shared';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectSeparator,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { useT } from '@/lib/i18n';
import type { SizeOption } from './use-import-sizes';

const LEAVE_OUT = 'leave_out';

/**
 * The class the IDs of the file belong to. The classes the model has come first; any other size
 * makes a new class.
 */
export function ClassSelect({
  question,
  sizes,
  size,
  leftOut = false,
  onSize,
  onLeaveOut,
  className,
  ...aria
}: {
  /** Null: for several models at once. */
  question: CatalogImportIdsDTO | null;
  sizes: readonly SizeOption[];
  size: number | null;
  leftOut?: boolean;
  onSize: (size: number) => void;
  /** Left out where the IDs have to go somewhere. */
  onLeaveOut?: () => void;
  className?: string;
  id?: string;
  'aria-label'?: string;
  'aria-invalid'?: boolean;
  'aria-describedby'?: string;
}) {
  const t = useT();
  const own = question?.classes ?? [];
  const others = sizes.filter((s) => !own.some((c) => c.size === s.size));
  const isReference = (value: number) => question?.referenceSize === value;
  return (
    <Select
      value={leftOut ? LEAVE_OUT : size === null ? '' : String(size)}
      onValueChange={(value) => (value === LEAVE_OUT ? onLeaveOut?.() : onSize(Number(value)))}
    >
      <SelectTrigger size="sm" className={className} {...aria}>
        <SelectValue placeholder={t('Choose|class')} />
      </SelectTrigger>
      <SelectContent>
        {own.map((c) => (
          <SelectItem key={c.size} value={String(c.size)}>
            {isReference(c.size)
              ? t('Class {size} (reference)', { size: c.size })
              : t('Class {size}', { size: c.size })}
          </SelectItem>
        ))}
        {own.length > 0 && others.length > 0 && <SelectSeparator />}
        {others.map((s) => (
          <SelectItem key={s.size} value={String(s.size)}>
            {s.isNew
              ? t('Class {size} (new in the list)', { size: s.size })
              : t('Class {size}', { size: s.size })}
          </SelectItem>
        ))}
        {onLeaveOut && (
          <>
            <SelectSeparator />
            <SelectItem value={LEAVE_OUT}>{t('Leave the IDs out')}</SelectItem>
          </>
        )}
      </SelectContent>
    </Select>
  );
}
