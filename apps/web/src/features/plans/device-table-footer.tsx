'use client';

import { Pencil } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useT } from '@/lib/i18n';
import { Dot } from './device-table-format';

const LINK = 'h-auto p-0 text-[11px] text-muted-foreground underline underline-offset-2';

/**
 * Line under a row's Device under test: where the table came from ("from runs" or "edited by …"),
 * its size, and Collapse / Expand (per row) or Reset to values from runs.
 */
export function DeviceTableFooter({
  edited,
  editedBy,
  summary,
  collapsed,
  onToggle,
  onReset,
}: {
  edited: boolean;
  editedBy?: string;
  summary: string;
  collapsed: boolean;
  onToggle: () => void;
  /** Present when the viewer may reset an edited table. */
  onReset?: () => void;
}) {
  const t = useT();
  return (
    <p className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-muted-foreground">
      {edited ? (
        <span className="inline-flex items-center gap-1 rounded-full bg-orange-50 px-2 py-px font-medium text-orange-700">
          <Pencil className="size-2.5" aria-hidden />

          {t('edited')}
        </span>
      ) : (
        <span className="inline-flex items-center gap-1 rounded-full bg-blue-50 px-2 py-px font-medium text-blue-700">
          <Dot color="#3B82F6" className="size-1.5" />

          {t('from runs')}
        </span>
      )}
      {edited && editedBy && <span> {t('by {editedBy}', { editedBy })}</span>}
      {(!edited || collapsed) && <span>{summary}</span>}
      <Button
        type="button"
        variant="link"
        size="sm"
        className={LINK}
        onClick={(e) => {
          e.stopPropagation();
          onToggle();
        }}
      >
        {collapsed ? t('Expand') : t('Collapse')}
      </Button>
      {edited && onReset && (
        <Button
          type="button"
          variant="link"
          size="sm"
          className={LINK}
          onClick={(e) => {
            e.stopPropagation();
            onReset();
          }}
        >
          {t('Reset to values from runs')}
        </Button>
      )}
    </p>
  );
}
