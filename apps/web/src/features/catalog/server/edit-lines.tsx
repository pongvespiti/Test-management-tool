'use client';

import {
  CATALOG_ALL_MARKETS,
  serverClasses,
  type AppVersionDTO,
  type CatalogModelDetailDTO,
  type CatalogServerValueDTO,
  type ServerClass,
} from '@tmt/shared';
import { useEffect, useRef } from 'react';
import { MonoId } from '@/components/common/mono-id';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { useT } from '@/lib/i18n';
import { ChoiceControls } from './choice-controls';
import { draftEntry, storedChoice, storedValue, type ServerRef } from './server-draft-model';
import { UnsavedDot } from './unsaved-dot';
import type { ServerEdit } from './use-server-edit';

interface LinesProps {
  model: CatalogModelDetailDTO;
  values: readonly CatalogServerValueDTO[];
  versions: readonly AppVersionDTO[];
  edit: ServerEdit;
}

const lineKey = (classId: number, market: string) => `${classId}:${market}`;

/** A line per class for all markets, and below it one for each market with a value of its own. */
export function EditLines(props: LinesProps & { disabled: boolean }) {
  const { model, values, edit, disabled } = props;
  const list = useRef<HTMLUListElement>(null);
  /** What takes the focus after the line that had it is gone. */
  const focusNext = useRef<string | null>(null);
  const focus = (selector: string | null) =>
    selector && list.current?.querySelector<HTMLElement>(selector)?.focus();
  useEffect(() => {
    if (!focusNext.current) return;
    focus(focusNext.current);
    focusNext.current = null;
  });
  return (
    <ul ref={list} className="border-t">
      {serverClasses(model).map((cls) => {
        const own = marketsOf(cls, model, values, edit);
        const free = model.markets.length > 1 ? model.markets.filter((m) => !own.includes(m)) : [];
        return (
          <li key={cls.id} data-class={cls.id} className="border-b">
            <EditLine {...props} cls={cls} market={CATALOG_ALL_MARKETS}>
              {free.length > 0 && !disabled && (
                <MarketMenu
                  cls={cls}
                  markets={free}
                  onChoose={(market) => edit.choose({ cls, market }, { state: 'open' })}
                  focusLine={(market) =>
                    focus(`[data-line="${lineKey(cls.id, market)}"] [role="radio"]`)
                  }
                />
              )}
            </EditLine>
            {own.map((market) => (
              <EditLine
                key={market}
                {...props}
                cls={cls}
                market={market}
                onGone={() => (focusNext.current = `[data-class="${cls.id}"] [data-markets]`)}
              />
            ))}
          </li>
        );
      })}
    </ul>
  );
}

/** Markets with a stored value or a change, those of the model first. */
function marketsOf(
  cls: ServerClass,
  model: CatalogModelDetailDTO,
  values: readonly CatalogServerValueDTO[],
  edit: ServerEdit,
): string[] {
  const told = new Set(
    [...values, ...edit.draft.entries].filter((v) => v.classId === cls.id).map((v) => v.market),
  );
  told.delete(CATALOG_ALL_MARKETS);
  const left = [...told]
    .filter((m) => !model.markets.includes(m))
    // A change for a market that is gone is told in the notice, not in a line.
    .filter((m) => values.some((v) => v.classId === cls.id && v.market === m));
  return [...model.markets.filter((m) => told.has(m)), ...left.toSorted()];
}

/** The button "Set for one market" with the markets that have no line yet. */
function MarketMenu({
  cls,
  markets,
  onChoose,
  focusLine,
}: {
  cls: ServerClass;
  markets: readonly string[];
  onChoose: (market: string) => void;
  focusLine: (market: string) => void;
}) {
  const t = useT();
  const chosen = useRef<string | null>(null);
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          size="sm"
          variant="ghost"
          className="px-2 text-primary"
          data-markets
          aria-label={t('Set {code} for one market', { code: cls.code })}
        >
          {t('Set for one market')}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="end"
        onCloseAutoFocus={(event) => {
          if (!chosen.current) return;
          event.preventDefault();
          focusLine(chosen.current);
          chosen.current = null;
        }}
      >
        {markets.map((market) => (
          <DropdownMenuItem
            key={market}
            onSelect={() => {
              chosen.current = market;
              onChoose(market);
            }}
          >
            {market}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function EditLine({
  model,
  values,
  versions,
  edit,
  disabled,
  cls,
  market,
  onGone,
  children,
}: LinesProps & {
  disabled: boolean;
  cls: ServerClass;
  market: string;
  /** The line goes with the button that was pressed. */
  onGone?: () => void;
  children?: React.ReactNode;
}) {
  const t = useT();
  const ref: ServerRef = { cls, market };
  const stored = storedValue(values, ref);
  const entry = draftEntry(edit.draft, ref);
  const choice = entry?.choice ?? storedChoice(stored);
  const own = market !== CATALOG_ALL_MARKETS;
  const outside = own && !model.markets.includes(market);
  const removed = own && choice.state === 'clear';
  const name = own ? t('{code}, {market} only|server', { code: cls.code, market }) : cls.code;
  const remove = () => {
    // A line that was never saved goes at once; its place in the focus goes to the menu.
    if (!stored) onGone?.();
    edit.choose(ref, removed ? storedChoice(stored) : { state: 'clear' });
  };
  return (
    <div
      role="group"
      aria-label={name}
      data-line={lineKey(cls.id, market)}
      className="flex min-h-11 flex-wrap items-center gap-x-2 gap-y-2 py-1.5"
    >
      {own ? (
        <span className={outside ? 'pl-3 text-sm' : 'w-20 pl-3 text-sm'}>
          {outside
            ? t('{market}, not a market of this model', { market })
            : t('{markets} only|server', { markets: market })}
        </span>
      ) : (
        <MonoId className="w-20">{cls.code}</MonoId>
      )}
      {removed ? (
        <span className="text-sm text-muted-foreground">
          {outside
            ? t('Removed when you save.')
            : t('Removed when you save. The value for all markets counts then.')}
        </span>
      ) : (
        !outside && (
          <ChoiceControls
            name={name}
            choice={choice}
            versions={versions}
            storedVersionId={stored?.version?.id}
            forMarket={own}
            disabled={disabled}
            onChange={(next) => edit.choose(ref, next)}
          />
        )
      )}
      <div className="ml-auto flex flex-wrap items-center gap-x-1 gap-y-1">
        {entry && <UnsavedDot>{t('Not saved yet|server')}</UnsavedDot>}
        {own && !disabled && (
          <Button
            size="sm"
            variant="outline"
            aria-label={
              removed
                ? t('Keep the {market} value of {code}', { market, code: cls.code })
                : t('Remove the {market} value of {code}', { market, code: cls.code })
            }
            onClick={remove}
          >
            {removed
              ? t('Keep {market} value', { market })
              : t('Remove {market} value', { market })}
          </Button>
        )}
        {children}
      </div>
    </div>
  );
}
