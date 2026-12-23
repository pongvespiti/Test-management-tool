'use client';

import { filterCatalogFunctions, groupCatalogFunctions } from '@tmt/shared';
import { useState } from 'react';
import { SearchInput } from '@/components/common/list-controls';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { pluralize } from '@/lib/format';
import { useT } from '@/lib/i18n';
import { useOptions } from '@/services/options';
import { FunctionName } from './function-name';
import type { BulkSpec } from './use-bulk-spec';

/** The functions to change, by group, with a search. */
export function BulkFunctionPicker({ bulk, onDone }: { bulk: BulkSpec; onDone: () => void }) {
  const t = useT();
  const maxSearch = useOptions().data?.limits.catalog.maxSearch;
  const [q, setQ] = useState('');
  const groups = groupCatalogFunctions(
    filterCatalogFunctions(bulk.snapshot.functions, { q, groupName: null }),
  );
  return (
    <div
      role="group"
      aria-label={t('Choose functions')}
      className="flex flex-col gap-3 rounded-xl border bg-card p-4 shadow-md"
    >
      <SearchInput
        aria-label={t('Find a function')}
        placeholder={t('Find a function…')}
        value={q}
        maxLength={maxSearch}
        onValueChange={setQ}
        onClear={() => setQ('')}
      />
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
                  className="scroll-mb-16"
                  checked={bulk.chosen.has(fn.id)}
                  onCheckedChange={(on) => bulk.toggleFunction(fn.id, on === true)}
                />
                <span>
                  <FunctionName fn={fn} />
                </span>
              </label>
            ))}
          </div>
        </fieldset>
      ))}
      {/* Stays at the foot of the panel: the list of a real catalog is longer than the panel. */}
      <div className="sticky -bottom-4 -mx-4 -mb-4 flex justify-end rounded-b-xl border-t bg-card px-4 py-3">
        <Button disabled={bulk.chosen.size === 0} onClick={onDone}>
          {bulk.chosen.size === 0
            ? t('Tick at least one')
            : t('Use {functions}', { functions: pluralize(bulk.chosen.size, 'function') })}
        </Button>
      </div>
    </div>
  );
}
