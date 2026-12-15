'use client';

import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { pluralize } from '@/lib/format';
import { useT } from '@/lib/i18n';

/**
 * Footer of a big list (design board 1C): "1–25 of 128 runs", "Rows per page" (choices from the
 * server), and ‹ Page 1 of 6 ›. The page and the page size live in the address with the filters.
 */
export function PagingFooter({
  page,
  pageSize,
  total,
  noun,
  sizes,
  onPage,
  onPageSize,
}: {
  page: number;
  pageSize: number;
  total: number;
  /** Counted noun of the rows (English, see `pluralize`), e.g. "test run". */
  noun: string;
  /** "Rows per page" choices; the picker is hidden when there is none to choose. */
  sizes: readonly number[];
  onPage: (page: number) => void;
  onPageSize: (size: number) => void;
}) {
  const t = useT();
  const pages = Math.max(1, Math.ceil(total / pageSize));
  const current = Math.min(page, pages);
  const first = total === 0 ? 0 : (current - 1) * pageSize + 1;
  const last = Math.min(total, current * pageSize);
  return (
    <div className="flex flex-wrap items-center gap-3 border-t px-4 py-2.5 text-[13px]">
      <span className="text-muted-foreground" aria-live="polite">
        {t('{from}–{to} of {total}', { from: first, to: last, total: pluralize(total, noun) })}
      </span>
      <span className="flex-1" />
      {sizes.length > 1 && (
        <>
          <span className="text-muted-foreground">{t('Rows per page')}</span>
          <Select value={String(pageSize)} onValueChange={(v) => onPageSize(Number(v))}>
            <SelectTrigger size="sm" className="h-[30px] w-[72px]" aria-label={t('Rows per page')}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {sizes.map((s) => (
                <SelectItem key={s} value={String(s)}>
                  {s}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </>
      )}
      <Button
        variant="outline"
        size="icon-sm"
        aria-label={t('Previous page')}
        disabled={current <= 1}
        onClick={() => onPage(current - 1)}
      >
        <ChevronLeft />
      </Button>
      <span>{t('Page {page} of {pages}', { page: current, pages })}</span>
      <Button
        variant="outline"
        size="icon-sm"
        aria-label={t('Next page')}
        disabled={current >= pages}
        onClick={() => onPage(current + 1)}
      >
        <ChevronRight />
      </Button>
    </div>
  );
}

/** The page size in use: the one in the address when the server offers it, else the default. */
export function pageSizeOf(fromUrl: number | null, sizes: readonly number[], fallback: number) {
  return fromUrl !== null && sizes.includes(fromUrl) ? fromUrl : fallback;
}
