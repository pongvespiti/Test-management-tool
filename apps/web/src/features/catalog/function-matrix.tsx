'use client';

import {
  catalogIdCounts,
  catalogSpecMap,
  catalogSpecValue,
  matchCatalogIds,
  type CatalogControlPath,
  type CatalogFunctionGroup,
  type CatalogFunctionRefDTO,
  type CatalogMatrixModelDTO,
} from '@tmt/shared';
import { AirVent } from 'lucide-react';
import Link from 'next/link';
import { useId, useRef, useState } from 'react';
import { MonoId } from '@/components/common/mono-id';
import { Popover, PopoverAnchor, PopoverContent } from '@/components/ui/popover';
import { pluralize } from '@/lib/format';
import { useT } from '@/lib/i18n';
import { routes } from '@/lib/routes';
import { cn } from '@/lib/utils';
import { FunctionName } from './function-name';
import { MatchLines } from './match-lines';
import { MatrixCellPanel } from './matrix-cell-panel';
import { matchLines } from './set-text';
import { CONTROL_PATH_TEXTS, SPEC_VALUE_TEXTS } from './spec-texts';
import { SpecChip } from './spec-value';
import { useGridFocus } from './use-grid-focus';

const HEAD = 'border-b bg-muted px-2 py-2 text-xs font-semibold text-muted-foreground';
/** The fixed first column. */
const FIRST = 'sticky left-0 w-[132px] min-w-[132px] border-r border-b pr-3 pl-5 text-left';
/** A name takes its own width up to a limit: the longest must not make the header row fill the box. */
const NAME = 'mx-auto block w-max break-words';
const CELL_RING =
  'rounded-md outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset';

/**
 * Models by functions, one control path at a time. A plain table with a fixed header row and model
 * column; it is one Tab stop (`useGridFocus`), and a press on a cell opens its panel.
 */
export function FunctionMatrix({
  models,
  groups,
  path,
  paths,
  oneGroup,
  ids,
}: {
  models: readonly CatalogMatrixModelDTO[];
  groups: readonly CatalogFunctionGroup<CatalogFunctionRefDTO>[];
  path: CatalogControlPath;
  paths: readonly CatalogControlPath[];
  /** A single group is chosen: the heading says what the columns are, not their group. */
  oneGroup: boolean;
  /** Text of the SW/EEPROM filter; adds the column "Where it was found". */
  ids: string;
}) {
  const t = useT();
  const functions = groups.flatMap((g) => g.functions);
  // Column 0 is the model; function ids start at 1.
  const grid = useGridFocus(
    models.map((m) => m.id),
    [0, ...functions.map((f) => f.id)],
  );
  const [open, setOpen] = useState<{ modelId: number; functionId: number } | null>(null);
  const anchor = useRef<HTMLElement>(null!);
  const titleId = useId();
  const openModel = models.find((m) => m.id === open?.modelId);
  const openFunction = functions.find((f) => f.id === open?.functionId);
  const header = t(CONTROL_PATH_TEXTS[path].header);

  return (
    <>
      <div className="max-h-[max(320px,calc(100dvh-330px))] scroll-pt-24 scroll-pl-[140px] overflow-auto border-t">
        <table
          role="grid"
          aria-label={header}
          className="min-w-full border-separate border-spacing-0 text-sm"
          onKeyDown={grid.onKeyDown}
          onFocus={grid.onFocus}
        >
          <thead className="sticky top-0 z-20">
            <tr>
              <th scope="col" rowSpan={2} className={cn(HEAD, FIRST, 'z-10')}>
                {t('Model')}
              </th>
              {ids && (
                <th scope="col" rowSpan={2} className={cn(HEAD, 'border-r pl-4 text-left')}>
                  {t('Where it was found')}
                </th>
              )}
              {oneGroup ? (
                <th scope="colgroup" colSpan={functions.length} className={cn(HEAD, 'text-sm')}>
                  <AirVent aria-hidden className="mr-2 inline size-4 align-text-bottom" />
                  {header}
                </th>
              ) : (
                groups.map((g) => (
                  <th
                    key={g.groupName}
                    scope="colgroup"
                    colSpan={g.functions.length}
                    className={cn(HEAD, 'border-r text-sm')}
                  >
                    <span className={cn(NAME, 'max-w-56')}>{g.groupName}</span>
                  </th>
                ))
              )}
            </tr>
            <tr>
              {functions.map((f) => (
                <th key={f.id} scope="col" className={cn(HEAD, 'min-w-[76px]')}>
                  <span className={cn(NAME, 'max-w-28')}>
                    <FunctionName fn={f} withThai={false} />
                  </span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {models.map((model, row) => {
              const specs = catalogSpecMap(model.specs);
              return (
                <tr key={model.id}>
                  <th scope="row" className={cn(FIRST, 'z-10 bg-card py-1.5 font-normal')}>
                    <Link
                      href={routes.catalogModel(model.id)}
                      className={cn('inline-flex min-h-6 items-center text-primary', CELL_RING)}
                      {...grid.cellProps(row, 0)}
                    >
                      <MonoId>{model.code}</MonoId>
                    </Link>
                    <span className="block text-[13px] text-muted-foreground">
                      {model.markets.join(', ')}
                    </span>
                  </th>
                  {ids && <FoundCell model={model} ids={ids} />}
                  {functions.map((fn, col) => {
                    const value = catalogSpecValue(specs, fn.id, path);
                    const name = t('{model}, {cell}: {value}', {
                      model: model.code,
                      cell: t(CONTROL_PATH_TEXTS[path].cell, { name: fn.name }),
                      value: t(SPEC_VALUE_TEXTS[value].label),
                    });
                    const shown = open?.modelId === model.id && open.functionId === fn.id;
                    return (
                      <td key={fn.id} className="border-b px-1 py-1 text-center">
                        <button
                          type="button"
                          aria-label={name}
                          title={name}
                          aria-haspopup="dialog"
                          aria-expanded={shown}
                          className={cn(
                            'inline-flex min-h-9 w-full items-center justify-center hover:bg-muted',
                            CELL_RING,
                            shown && 'ring-2 ring-primary',
                          )}
                          onClick={(e) => {
                            anchor.current = e.currentTarget;
                            setOpen({ modelId: model.id, functionId: fn.id });
                          }}
                          {...grid.cellProps(row, col + 1)}
                        >
                          <SpecChip value={value} />
                        </button>
                      </td>
                    );
                  })}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <Popover
        open={Boolean(openModel && openFunction)}
        onOpenChange={(next) => !next && setOpen(null)}
      >
        <PopoverAnchor virtualRef={anchor} />
        <PopoverContent
          // A new panel for another cell, so that it takes the focus again.
          key={open && `${open.modelId}:${open.functionId}`}
          className="w-80"
          align="start"
          aria-labelledby={titleId}
          // A press on another cell moves the panel there; closing it first would swallow it.
          onInteractOutside={(e) => {
            if ((e.target as Element).closest?.('[aria-haspopup="dialog"][data-row]'))
              e.preventDefault();
          }}
          onCloseAutoFocus={(e) => {
            e.preventDefault();
            // Back to the cell, unless the person has gone somewhere else meanwhile.
            if (!document.activeElement || document.activeElement === document.body)
              anchor.current?.focus();
          }}
        >
          {openModel && openFunction && (
            <MatrixCellPanel
              titleId={titleId}
              model={openModel}
              fn={openFunction}
              paths={paths}
              onClose={() => setOpen(null)}
            />
          )}
        </PopoverContent>
      </Popover>
    </>
  );
}

/** Which classes have the ID and where, and how many of the model's classes that is. */
function FoundCell({ model, ids }: { model: CatalogMatrixModelDTO; ids: string }) {
  const t = useT();
  return (
    <td className="min-w-[210px] border-r border-b py-1.5 pr-3 pl-4">
      <MatchLines lines={matchLines(model, ids)} />
      <span className="text-[13px] text-muted-foreground">
        {t('{n} of {classes}', {
          n: matchCatalogIds(model, ids).length,
          classes: pluralize(catalogIdCounts(model).total, 'class', 'classes'),
        })}
      </span>
    </td>
  );
}
