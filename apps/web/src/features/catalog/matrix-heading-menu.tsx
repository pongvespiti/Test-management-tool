'use client';

import {
  catalogSupportedCount,
  type CatalogControlPath,
  type CatalogFunctionRefDTO,
  type CatalogServerFeatureRefDTO,
  type CatalogSpecValue,
  type CatalogValueSort,
} from '@tmt/shared';
import { ArrowDown, ArrowUp, Check, EyeOff, Pin, PinOff, X, type LucideIcon } from 'lucide-react';
import { useId, type ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { pluralize } from '@/lib/format';
import { useT } from '@/lib/i18n';
import { cn } from '@/lib/utils';
import { FunctionName } from './function-name';
import type { FunctionCount } from './matrix-rows';
import { CONTROL_PATH_TEXTS, SPEC_VALUE_TEXTS, VALUE_SORT_TEXTS } from './spec-texts';
import { SpecValueText } from './spec-value';

/** Whether a column is pinned, and whether it may be. */
export interface PinState {
  pinned: boolean;
  /** False when the pinned columns already take the room there is. */
  room: boolean;
  onToggle: () => void;
}

const SORT_ICONS = { asc: ArrowUp, desc: ArrowDown } as const;

/** Menu of a function heading: show only some values, order by the value, pin or hide it. */
export function FunctionHeadingMenu({
  titleId,
  fn,
  path,
  count: { counts, total },
  values,
  selected,
  onToggle,
  sorted,
  onSort,
  pin,
  onHide,
  onClose,
}: {
  titleId: string;
  fn: CatalogFunctionRefDTO;
  path: CatalogControlPath;
  count: FunctionCount;
  /** All spec values there are, in order. */
  values: readonly CatalogSpecValue[];
  /** Values shown now; none = all of them. */
  selected: readonly CatalogSpecValue[];
  onToggle: (value: CatalogSpecValue) => void;
  sorted: CatalogValueSort['dir'] | null;
  onSort: (dir: CatalogValueSort['dir'] | null) => void;
  pin: PinState;
  onHide: () => void;
  onClose: () => void;
}) {
  const t = useT();
  const onlyId = useId();
  const sortId = useId();
  return (
    <div className="text-[13px]">
      <MenuTitle
        titleId={titleId}
        title={<FunctionName fn={fn} />}
        onClose={onClose}
        text={`${fn.groupName}, ${t(CONTROL_PATH_TEXTS[path].line)}. ${t(
          '{n} of {models} have it: Read/Write or Read only.',
          { n: catalogSupportedCount(counts), models: pluralize(total, 'model') },
        )}`}
      />
      <div role="group" aria-labelledby={onlyId} className="border-t py-1.5">
        <MenuCaption id={onlyId}>{t('Show only')}</MenuCaption>
        {values.map((value) => (
          <label
            key={value}
            className="flex min-h-8 cursor-pointer items-center gap-2.5 px-3.5 hover:bg-muted"
          >
            <Checkbox
              aria-label={t(SPEC_VALUE_TEXTS[value].label)}
              checked={selected.includes(value)}
              onCheckedChange={() => onToggle(value)}
            />
            <span className="min-w-0 flex-1">
              <SpecValueText value={value} />
            </span>
            <span className="text-xs text-muted-foreground tabular-nums">{counts[value]}</span>
          </label>
        ))}
      </div>
      <div role="group" aria-labelledby={sortId} className="border-t py-1.5">
        <MenuCaption id={sortId}>{t('Sort by this value')}</MenuCaption>
        {(['asc', 'desc'] as const).map((dir) => (
          <MenuButton
            key={dir}
            icon={SORT_ICONS[dir]}
            pressed={sorted === dir}
            onClick={() => onSort(dir)}
          >
            {t(VALUE_SORT_TEXTS[dir])}
          </MenuButton>
        ))}
        {sorted && (
          <MenuButton icon={X} onClick={() => onSort(null)}>
            {t('Clear the order')}
          </MenuButton>
        )}
      </div>
      <PlaceButtons pin={pin} onHide={onHide} />
    </div>
  );
}

/** Menu of a server feature: its values filter and order nothing, so it only pins and hides. */
export function ServerHeadingMenu({
  titleId,
  feature,
  pin,
  onHide,
  onClose,
}: {
  titleId: string;
  feature: CatalogServerFeatureRefDTO;
  pin: PinState;
  onHide: () => void;
  onClose: () => void;
}) {
  const t = useT();
  return (
    <div className="text-[13px]">
      <MenuTitle
        titleId={titleId}
        title={<FunctionName fn={feature} />}
        text={t('From server')}
        onClose={onClose}
      />
      <PlaceButtons pin={pin} onHide={onHide} />
    </div>
  );
}

function PlaceButtons({ pin, onHide }: { pin: PinState; onHide: () => void }) {
  const t = useT();
  return (
    <div className="border-t py-1.5">
      <PinButton pin={pin} />
      <MenuButton icon={EyeOff} onClick={onHide}>
        {t('Hide this column')}
      </MenuButton>
    </div>
  );
}

/** Menu of the heading "Model". */
export function ModelHeadingMenu({
  titleId,
  sorted,
  onSort,
  pin,
  onClose,
}: {
  titleId: string;
  /** The models are in the order of their codes. */
  sorted: boolean;
  onSort: () => void;
  pin: PinState;
  onClose: () => void;
}) {
  const t = useT();
  return (
    <div className="text-[13px]">
      <MenuTitle titleId={titleId} title={t('Model')} onClose={onClose} />
      <div className="border-t py-1.5">
        <MenuButton icon={ArrowUp} pressed={sorted} onClick={onSort}>
          {t('Sort by model code')}
        </MenuButton>
        <PinButton pin={pin} />
      </div>
    </div>
  );
}

function MenuTitle({
  titleId,
  title,
  text,
  onClose,
}: {
  titleId: string;
  title: ReactNode;
  text?: string;
  onClose: () => void;
}) {
  const t = useT();
  return (
    <div className="flex items-start gap-2 py-2 pr-2 pl-3.5">
      <div className="min-w-0 flex-1 pt-1">
        <h2 id={titleId} className="text-sm font-semibold">
          {title}
        </h2>
        {text && <p className="text-xs text-muted-foreground">{text}</p>}
      </div>
      {/* No tooltip: it would take the first Esc, which has to close the menu. */}
      <Button
        type="button"
        variant="ghost"
        size="icon-sm"
        aria-label={t('Close')}
        className="text-muted-foreground"
        onClick={onClose}
      >
        <X />
      </Button>
    </div>
  );
}

function MenuCaption({ id, children }: { id: string; children: ReactNode }) {
  return (
    <p id={id} className="px-3.5 pt-1 pb-0.5 text-xs font-semibold text-muted-foreground">
      {children}
    </p>
  );
}

function PinButton({ pin }: { pin: PinState }) {
  const t = useT();
  const blocked = !pin.pinned && !pin.room;
  return (
    <>
      <MenuButton icon={pin.pinned ? PinOff : Pin} disabled={blocked} onClick={pin.onToggle}>
        {pin.pinned ? t('Unpin') : t('Pin')}
      </MenuButton>
      {blocked && (
        <p className="px-3.5 pb-1 text-xs text-muted-foreground">
          {t('No room to pin more columns. Unpin one first.')}
        </p>
      )}
    </>
  );
}

function MenuButton({
  icon: Icon,
  pressed,
  disabled,
  onClick,
  children,
}: {
  icon: LucideIcon;
  /** For a choice: whether it is the one in use. */
  pressed?: boolean;
  disabled?: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-pressed={pressed}
      disabled={disabled}
      className={cn(
        'flex min-h-8 w-full items-center gap-2.5 px-3.5 text-left outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset disabled:opacity-50',
        pressed && 'font-semibold',
      )}
      onClick={onClick}
    >
      <Icon aria-hidden className="size-4 flex-none text-muted-foreground" />
      <span className="flex-1">{children}</span>
      {pressed && <Check aria-hidden className="size-4 text-primary" />}
    </button>
  );
}
