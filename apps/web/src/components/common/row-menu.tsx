'use client';

import { MoreHorizontal } from 'lucide-react';
import { Fragment } from 'react';
import { IconButton } from '@/components/common/icon-button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { useT } from '@/lib/i18n';

export interface RowMenuItem {
  /** English text (translated here). */
  label: string;
  onSelect: () => void;
  /** Red, after a separator (Delete). */
  destructive?: boolean;
  disabled?: boolean;
  /** Left out when false (no permission). */
  visible?: boolean;
}

/** The "⋯" menu of a list row (boards 4A–4G). Renders nothing when no item is visible. */
export function RowMenu({ name, items }: { name: string; items: readonly RowMenuItem[] }) {
  const t = useT();
  const shown = items.filter((i) => i.visible !== false);
  if (shown.length === 0) return null;
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <IconButton label={t('Actions for {name}', { name })}>
          <MoreHorizontal />
        </IconButton>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        {shown.map((item, i) => (
          <Fragment key={item.label}>
            {item.destructive && i > 0 && <DropdownMenuSeparator />}
            <DropdownMenuItem
              variant={item.destructive ? 'destructive' : 'default'}
              disabled={item.disabled}
              onSelect={item.onSelect}
            >
              {t(item.label)}
            </DropdownMenuItem>
          </Fragment>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
