import type {
  CatalogControlPath,
  CatalogMatrixModelDTO,
  CatalogSpecValue,
  CatalogValueFilter,
  CatalogValueSort,
} from '@tmt/shared';
import { MatrixCellPanel } from './matrix-cell-panel';
import type { MatrixColumn } from './matrix-columns';
import {
  FunctionHeadingMenu,
  ModelHeadingMenu,
  ServerHeadingMenu,
  type PinState,
} from './matrix-heading-menu';
import { valuesFor, type FunctionCount } from './matrix-rows';

/** What the popover of the matrix holds: the panel of a cell, or the menu of a heading. */
export function MatrixPanelContent({
  titleId,
  heading,
  model,
  column,
  counts,
  path,
  paths,
  specValues,
  filters,
  sort,
  pinState,
  onToggleValue,
  onSort,
  onHide,
  onLeave,
  onClose,
}: {
  titleId: string;
  /** The heading of the column is open, not a cell. */
  heading: boolean;
  model: CatalogMatrixModelDTO | undefined;
  column: MatrixColumn;
  counts: ReadonlyMap<number, FunctionCount>;
  path: CatalogControlPath;
  paths: readonly CatalogControlPath[];
  specValues: readonly CatalogSpecValue[];
  filters: readonly CatalogValueFilter[];
  sort: CatalogValueSort | null;
  pinState: (columnId: string) => PinState;
  onToggleValue: (functionId: number, path: CatalogControlPath, value: CatalogSpecValue) => void;
  onSort: (sort: CatalogValueSort | null) => void;
  onHide: (columnId: string) => void;
  onLeave: (modelId: number, columnId: string) => void;
  onClose: () => void;
}) {
  if (!heading)
    return model && column.kind === 'function' ? (
      <MatrixCellPanel
        titleId={titleId}
        model={model}
        fn={column.fn}
        paths={paths}
        onLeave={() => onLeave(model.id, column.id)}
        onClose={onClose}
      />
    ) : null;
  const pin = pinState(column.id);
  const hide = () => {
    onHide(column.id);
    onClose();
  };
  if (column.kind === 'server')
    return (
      <ServerHeadingMenu
        titleId={titleId}
        feature={column.feature}
        pin={pin}
        onHide={hide}
        onClose={onClose}
      />
    );
  if (column.kind !== 'function')
    return (
      <ModelHeadingMenu
        titleId={titleId}
        sorted={sort === null}
        onSort={() => onSort(null)}
        pin={pin}
        onClose={onClose}
      />
    );
  const { fn } = column;
  return (
    <FunctionHeadingMenu
      titleId={titleId}
      fn={fn}
      path={path}
      count={counts.get(fn.id)!}
      values={specValues}
      selected={valuesFor(filters, fn.id, path)}
      onToggle={(value) => onToggleValue(fn.id, path, value)}
      sorted={sort?.functionId === fn.id && sort.controlPath === path ? sort.dir : null}
      onSort={(dir) => onSort(dir && { functionId: fn.id, controlPath: path, dir })}
      pin={pin}
      onHide={hide}
      onClose={onClose}
    />
  );
}
