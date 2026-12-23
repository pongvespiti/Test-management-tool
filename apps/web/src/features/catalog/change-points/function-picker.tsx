'use client';

import {
  filterCatalogFunctions,
  groupCatalogFunctions,
  type CatalogFunctionDTO,
} from '@tmt/shared';
import { ExternalLink } from 'lucide-react';
import { useRef, useState } from 'react';
import { SearchInput } from '@/components/common/list-controls';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { useT } from '@/lib/i18n';
import { routes } from '@/lib/routes';
import { useOptions } from '@/services/options';
import { FunctionName } from '../function-name';

/**
 * The functions a change point touches, by group, with a search. It stands in the dialog itself:
 * a floating panel over a dialog cannot be scrolled with the wheel.
 */
export function FunctionPicker({
  functions,
  chosen,
  modelId,
  onToggle,
  onAddAll,
  onDone,
}: {
  /** The functions in use now. */
  functions: readonly CatalogFunctionDTO[];
  chosen: ReadonlySet<number>;
  /** The model whose spec the link opens. */
  modelId: number;
  onToggle: (fn: CatalogFunctionDTO, on: boolean) => void;
  onAddAll: () => void;
  onDone: () => void;
}) {
  const t = useT();
  const maxSearch = useOptions().data?.limits.catalog.maxSearch;
  const [q, setQ] = useState('');
  const doneButton = useRef<HTMLButtonElement>(null);
  const groups = groupCatalogFunctions(filterCatalogFunctions(functions, { q, groupName: null }));
  return (
    <div
      role="group"
      aria-label={t('Choose functions')}
      data-function-picker
      className="flex flex-col gap-3 rounded-lg border bg-card p-4 shadow-md sm:col-span-2"
      onKeyDown={(e) => {
        // The first Esc closes this list, not the dialog around it (see `isInPicker`).
        if (e.key === 'Escape') onDone();
        // Enter in the search must not save the dialog.
        if (e.key === 'Enter' && e.target instanceof HTMLInputElement) e.preventDefault();
      }}
    >
      <div className="flex flex-wrap items-center gap-3">
        <SearchInput
          autoFocus
          aria-label={t('Find a function')}
          placeholder={t('Find a function…')}
          value={q}
          maxLength={maxSearch}
          onValueChange={setQ}
          onClear={() => setQ('')}
          className="min-w-0 flex-[1_1_220px]"
        />
        <Button
          type="button"
          variant="outline"
          disabled={functions.every((f) => chosen.has(f.id))}
          onClick={() => {
            onAddAll();
            // The pressed button is off now: go on from the next step.
            doneButton.current?.focus();
          }}
        >
          {t('All functions')}
        </Button>
      </div>
      {/* The space at the sides keeps the focus ring of the tick boxes whole. */}
      <div className="-mx-1 flex max-h-64 flex-col gap-3 overflow-y-auto px-1">
        {groups.length === 0 && (
          <p className="text-sm text-muted-foreground">{t('No functions match')}</p>
        )}
        {groups.map((group) => (
          <fieldset key={group.groupName}>
            <legend className="mb-1 text-xs font-semibold text-muted-foreground">
              {group.groupName}
            </legend>
            <div className="grid gap-x-4 sm:grid-cols-2">
              {group.functions.map((fn) => (
                <label key={fn.id} className="flex min-h-8 items-center gap-3 text-sm">
                  <Checkbox
                    checked={chosen.has(fn.id)}
                    onCheckedChange={(on) => onToggle(fn, on === true)}
                  />
                  <span>
                    <FunctionName fn={fn} />
                  </span>
                </label>
              ))}
            </div>
          </fieldset>
        ))}
      </div>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 border-t pt-3 text-[13px]">
        <span className="text-muted-foreground">{t('Is it a new mode?')}</span>
        <NewTabLink href={routes.catalogFunctionList}>{t('Manage lists')}</NewTabLink>
        <NewTabLink href={routes.catalogModel(modelId)}>{t('Edit spec')}</NewTabLink>
        <Button ref={doneButton} type="button" size="sm" className="ml-auto" onClick={onDone}>
          {t('Done')}
        </Button>
      </div>
    </div>
  );
}

function NewTabLink({ href, children }: { href: string; children: string }) {
  const t = useT();
  return (
    <Button asChild variant="link" size="sm" className="h-7 px-0">
      <a href={href} target="_blank" rel="noopener">
        {children}
        <ExternalLink aria-hidden className="size-3.5" />
        <span className="sr-only">{t('(opens in a new tab)')}</span>
      </a>
    </Button>
  );
}

/** For `onEscapeKeyDown` of the dialog: Esc inside the open list closes only the list. */
export const isInPicker = (target: EventTarget | null): boolean =>
  target instanceof Element && target.closest('[data-function-picker]') !== null;
