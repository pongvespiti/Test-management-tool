'use client';

import type { CatalogServerFeatureRefDTO } from '@tmt/shared';
import { ChevronDown, Server } from 'lucide-react';
import { useT } from '@/lib/i18n';
import { cn } from '@/lib/utils';
import { FunctionName } from '../function-name';
import { CELL_RING, HEAD_BUTTON } from '../matrix-cell-styles';
import { serverColumnId } from '../matrix-columns';

/** Over the columns from the server: their name, and what to know about the values. */
export function ServerGroupName({ line }: { line: string }) {
  const t = useT();
  return (
    <>
      <Server aria-hidden className="mr-1.5 inline size-3.5 align-[-2px]" />
      {t('From server')} <span className="font-normal text-muted-foreground">{line}</span>
    </>
  );
}

/** Heading of a server feature: it opens its menu, and has no count. */
export function ServerHeading({
  feature,
  open,
  col,
  active,
  onOpen,
}: {
  feature: CatalogServerFeatureRefDTO;
  open: boolean;
  /** Place in the grid (`useGridFocus`). */
  col: number;
  active: boolean;
  onOpen: (columnId: string, heading: HTMLElement) => void;
}) {
  const t = useT();
  const name = t('{name} from server', { name: feature.name });
  return (
    <button
      type="button"
      aria-label={name}
      title={name}
      aria-haspopup="dialog"
      aria-expanded={open}
      className={cn(HEAD_BUTTON, CELL_RING, 'items-center justify-between px-0 py-0.5')}
      data-row={0}
      data-col={col}
      tabIndex={active ? 0 : -1}
      onClick={(e) => onOpen(serverColumnId(feature.id), e.currentTarget)}
    >
      <span className="line-clamp-2 max-w-full px-1 leading-[14px] [overflow-wrap:anywhere]">
        <FunctionName fn={feature} withThai={false} />
      </span>
      <ChevronDown aria-hidden className="size-3" />
    </button>
  );
}
