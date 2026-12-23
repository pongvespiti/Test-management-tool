'use client';

import type { CatalogControlPath, CatalogFunctionDTO } from '@tmt/shared';
import { Plus, X } from 'lucide-react';
import type { RefObject } from 'react';
import { IconButton } from '@/components/common/icon-button';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { useT } from '@/lib/i18n';
import { cn } from '@/lib/utils';
import { useOptions } from '@/services/options';
import { CONTROL_PATH_TEXTS } from '../spec-texts';
import { functionIssue, type DraftFunction } from './review-form';

/** The functions of one point, each with a tick for App and for Remote. */
export function TouchedFunctions({
  labelledBy,
  point,
  value,
  functions,
  picking,
  addButton,
  onPick,
  onChange,
}: {
  labelledBy: string;
  /** Number of the point, for the names of its buttons. */
  point: number;
  value: readonly DraftFunction[];
  functions: readonly CatalogFunctionDTO[] | undefined;
  picking: boolean;
  addButton: RefObject<HTMLButtonElement | null>;
  onPick: () => void;
  onChange: (value: DraftFunction[]) => void;
}) {
  const t = useT();
  const paths = useOptions().data?.values.catalogControlPaths ?? [];
  const toggle = (fn: DraftFunction, path: CatalogControlPath, on: boolean) =>
    onChange(
      value.map((f) =>
        f === fn
          ? {
              ...f,
              controlPaths: paths.filter((p) => (p === path ? on : f.controlPaths.includes(p))),
            }
          : f,
      ),
    );
  return (
    <div role="group" aria-labelledby={labelledBy} className="flex flex-wrap items-center gap-1.5">
      <div className="flex max-h-56 max-w-full flex-wrap items-center gap-1.5 overflow-y-auto">
        {value.length === 0 && (
          <span className="text-[13px] text-muted-foreground">{t('None|functions')}</span>
        )}
        {value.map((fn) => {
          const issue = functionIssue(fn, functions);
          const retired = functions?.some((f) => f.id === fn.functionId && f.retiredAt !== null);
          return (
            <div
              key={fn.functionId}
              role="group"
              aria-label={fn.name}
              className={cn(
                'flex min-h-8 max-w-full flex-wrap items-center gap-x-2.5 rounded-md border bg-card py-0.5 pr-0.5 pl-2.5 text-[13px]',
                issue && 'border-warning',
              )}
            >
              <b lang="en" className="font-semibold [overflow-wrap:anywhere]">
                {fn.name}
              </b>
              {issue === 'gone' ? (
                <span className="text-warning">{t('No longer in the list')}</span>
              ) : (
                <>
                  {retired && <span className="text-muted-foreground">{t('Retired')}</span>}
                  {paths.map((path) => {
                    const on = fn.controlPaths.includes(path);
                    return (
                      <label key={path} className="flex min-h-6 items-center gap-1.5">
                        <Checkbox
                          checked={on}
                          // A retired function keeps what it had; nothing new is added for it.
                          disabled={!on && retired && !fn.stored.includes(path)}
                          onCheckedChange={(next) => toggle(fn, path, next === true)}
                        />
                        {t(CONTROL_PATH_TEXTS[path].short)}
                      </label>
                    );
                  })}
                </>
              )}
              <IconButton
                label={t('Take out {name}', { name: fn.name })}
                className="size-7"
                onClick={() => {
                  onChange(value.filter((f) => f !== fn));
                  // The pressed button is gone: keep the focus in the point.
                  addButton.current?.focus();
                }}
              >
                <X />
              </IconButton>
            </div>
          );
        })}
      </div>
      <Button
        ref={addButton}
        type="button"
        size="sm"
        variant="ghost"
        className="text-primary"
        disabled={!functions}
        aria-expanded={picking}
        aria-label={t('Add functions to change point {n}', { n: point })}
        onClick={onPick}
      >
        <Plus /> {t('Add|functions')}
      </Button>
    </div>
  );
}
