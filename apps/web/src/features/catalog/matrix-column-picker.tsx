'use client';

import {
  filterCatalogFunctions,
  type CatalogFunctionGroup,
  type CatalogFunctionRefDTO,
} from '@tmt/shared';
import { Pin, PinOff } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { ExpandToggle } from '@/components/common/expand-toggle';
import { SearchInput } from '@/components/common/list-controls';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { useT } from '@/lib/i18n';
import { FunctionName } from './function-name';
import { FOUND_COLUMN, functionColumnId, MODEL_COLUMN, type MatrixLayout } from './matrix-columns';
import type { MatrixView } from './use-matrix-view';

const idsOf = (group: CatalogFunctionGroup<CatalogFunctionRefDTO>) =>
  group.functions.map((f) => functionColumnId(f.id));

/** Tick boxes and pins of the columns, functions by group. */
export function MatrixColumnPicker({
  view,
  groups,
  layout,
  showFound,
  group: onlyGroup,
  onGroup,
  shown,
  total,
}: {
  view: MatrixView;
  groups: readonly CatalogFunctionGroup<CatalogFunctionRefDTO>[];
  layout: MatrixLayout;
  showFound: boolean;
  group: string | null;
  onGroup: (name: string | null) => void;
  /** Functions with a column, and all of them. */
  shown: number;
  total: number;
}) {
  const t = useT();
  const [q, setQ] = useState('');
  const [opened, setOpened] = useState<ReadonlySet<string>>(new Set());
  const searching = q.trim() !== '';
  const listed = searching
    ? groups
        .map((g) => ({
          ...g,
          functions: filterCatalogFunctions(g.functions, { q, groupName: null }),
        }))
        .filter((g) => g.functions.length > 0)
    : groups;
  const toggleOpen = (name: string) =>
    setOpened((before) => {
      const next = new Set(before);
      if (!next.delete(name)) next.add(name);
      return next;
    });
  const allIds = [MODEL_COLUMN, ...(showFound ? [FOUND_COLUMN] : []), ...groups.flatMap(idsOf)];
  // The limit is in the way of something: a chosen pin that does not fit, or any column to come.
  const full = allIds.some(
    (id) => layout.noRoomFor(id) || (!view.pinned.includes(id) && !layout.canPin(id)),
  );
  const pin = (id: string, name: string) => (
    <PinToggle
      name={name}
      pinned={view.pinned.includes(id)}
      noRoom={layout.noRoomFor(id)}
      disabled={!view.pinned.includes(id) && !layout.canPin(id)}
      onToggle={() => view.togglePin(id)}
    />
  );

  return (
    <>
      <div className="flex flex-col gap-2 px-3.5 pt-2.5 pb-2">
        <p className="flex items-baseline justify-between gap-3">
          <span className="font-semibold">{t('Columns')}</span>
          <span className="text-xs text-muted-foreground">
            {t('{shown} of {total} functions shown', { shown, total })}
          </span>
        </p>
        <SearchInput
          aria-label={t('Find a column')}
          placeholder={t('Find a column…')}
          value={q}
          onValueChange={setQ}
        />
        {full && (
          <p role="status" className="text-xs text-muted-foreground">
            {t('The pinned columns take the room there is. Unpin one to pin another.')}
          </p>
        )}
      </div>
      <div className="min-h-24 flex-1 overflow-y-auto border-t py-1">
        {!searching && (
          <ul aria-label={t('Fixed columns')}>
            <ColumnLine
              name={t('Model')}
              aside={t('Always shown')}
              pin={pin(MODEL_COLUMN, t('Model'))}
            />
            {showFound && (
              <ColumnLine
                name={t('Where it was found')}
                aside={t('Always shown')}
                pin={pin(FOUND_COLUMN, t('Where it was found'))}
              />
            )}
          </ul>
        )}
        {listed.map((g) => {
          const ids = idsOf(g);
          const on = ids.filter((id) => !view.hidden.has(id)).length;
          const open = searching || opened.has(g.groupName);
          const only = onlyGroup === g.groupName;
          return (
            <div key={g.groupName} role="group" aria-label={g.groupName}>
              <div className="flex min-h-8 items-center gap-1.5 pr-3.5 pl-2 hover:bg-muted">
                <ExpandToggle
                  open={open}
                  label={t(open ? 'Collapse {name}' : 'Expand {name}', { name: g.groupName })}
                  disabled={searching}
                  onClick={() => toggleOpen(g.groupName)}
                />
                <label className="flex min-w-0 flex-1 cursor-pointer items-center gap-2 py-1">
                  <Checkbox
                    aria-label={t('Show all of {name}', { name: g.groupName })}
                    checked={on === ids.length ? true : on > 0 ? 'indeterminate' : false}
                    onCheckedChange={(next) => view.setHidden(ids, next !== true)}
                  />
                  <span className="truncate font-semibold">{g.groupName}</span>
                  <span className="flex-none text-xs text-muted-foreground tabular-nums">
                    {on === ids.length
                      ? ids.length
                      : t('{shown} of {total}|columns', { shown: on, total: ids.length })}
                  </span>
                </label>
                {!searching && (
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    className="h-6 px-1.5 text-xs text-primary"
                    // Pressed, it says and does something else.
                    aria-label={only ? undefined : t('Only {name}', { name: g.groupName })}
                    onClick={() => onGroup(only ? null : g.groupName)}
                  >
                    {only ? t('All groups') : t('Only|group')}
                  </Button>
                )}
              </div>
              {open && (
                <ul>
                  {g.functions.map((fn) => {
                    const id = functionColumnId(fn.id);
                    return (
                      <ColumnLine
                        key={fn.id}
                        name={<FunctionName fn={fn} />}
                        checked={!view.hidden.has(id)}
                        onToggle={() => view.toggleHidden(id)}
                        pin={view.hidden.has(id) ? null : pin(id, fn.name)}
                      />
                    );
                  })}
                </ul>
              )}
            </div>
          );
        })}
        {listed.length === 0 && (
          <p className="px-3.5 py-2 text-muted-foreground">{t('No match')}</p>
        )}
      </div>
    </>
  );
}

function ColumnLine({
  name,
  aside,
  checked,
  onToggle,
  pin,
}: {
  name: ReactNode;
  aside?: string;
  checked?: boolean;
  /** Left out for a column that cannot be hidden. */
  onToggle?: () => void;
  pin: ReactNode;
}) {
  return (
    <li className="flex min-h-8 items-center gap-2 pr-3.5 pl-3.5 hover:bg-muted">
      {onToggle ? (
        <label className="flex min-w-0 flex-1 cursor-pointer items-center gap-2 py-1 pl-[26px]">
          <Checkbox checked={checked} onCheckedChange={onToggle} />
          <span className="min-w-0 truncate">{name}</span>
        </label>
      ) : (
        <span className="min-w-0 flex-1 truncate font-medium">{name}</span>
      )}
      {aside && <span className="text-xs text-muted-foreground">{aside}</span>}
      {pin}
    </li>
  );
}

function PinToggle({
  name,
  pinned,
  noRoom,
  disabled,
  onToggle,
}: {
  name: string;
  pinned: boolean;
  noRoom: boolean;
  disabled: boolean;
  onToggle: () => void;
}) {
  const t = useT();
  const Icon = pinned ? PinOff : Pin;
  return (
    <span className="flex flex-none items-center gap-1">
      {noRoom && <span className="text-xs text-muted-foreground">{t('No room now')}</span>}
      <Button
        type="button"
        size="icon-sm"
        variant="ghost"
        className={pinned ? 'size-6 rounded text-primary' : 'size-6 rounded text-muted-foreground'}
        aria-label={t(pinned ? 'Unpin {name}' : 'Pin {name}', { name })}
        title={t(pinned ? 'Unpin {name}' : 'Pin {name}', { name })}
        disabled={disabled}
        onClick={onToggle}
      >
        <Icon aria-hidden className="size-3.5" />
      </Button>
    </span>
  );
}
