import type {
  CatalogControlPath,
  CatalogFunctionRefDTO,
  CatalogMatrixModelDTO,
  CatalogSpecValue,
  CatalogValueFilter,
  CatalogValueSort,
} from '@tmt/shared';
import { MatrixCellPanel } from './matrix-cell-panel';
import { functionColumnId, MODEL_COLUMN } from './matrix-columns';
import { FunctionHeadingMenu, ModelHeadingMenu, type PinState } from './matrix-heading-menu';
import { valuesFor, type FunctionCount } from './matrix-rows';

/** What the popover of the matrix holds: the panel of a cell, or the menu of a heading. */
export function MatrixPanelContent({
  titleId,
  heading,
  model,
  fn,
  count,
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
  /** A heading is open: that of `fn`, or that of the model column without one. */
  heading: boolean;
  model: CatalogMatrixModelDTO | undefined;
  fn: CatalogFunctionRefDTO | undefined;
  count: FunctionCount | undefined;
  path: CatalogControlPath;
  paths: readonly CatalogControlPath[];
  specValues: readonly CatalogSpecValue[];
  filters: readonly CatalogValueFilter[];
  sort: CatalogValueSort | null;
  pinState: (columnId: string) => PinState;
  onToggleValue: (functionId: number, path: CatalogControlPath, value: CatalogSpecValue) => void;
  onSort: (sort: CatalogValueSort | null) => void;
  onHide: (columnId: string) => void;
  onLeave: (modelId: number, functionId: number) => void;
  onClose: () => void;
}) {
  if (!heading)
    return model && fn ? (
      <MatrixCellPanel
        titleId={titleId}
        model={model}
        fn={fn}
        paths={paths}
        onLeave={() => onLeave(model.id, fn.id)}
        onClose={onClose}
      />
    ) : null;
  if (!fn || !count)
    return (
      <ModelHeadingMenu
        titleId={titleId}
        sorted={sort === null}
        onSort={() => onSort(null)}
        pin={pinState(MODEL_COLUMN)}
        onClose={onClose}
      />
    );
  const columnId = functionColumnId(fn.id);
  return (
    <FunctionHeadingMenu
      titleId={titleId}
      fn={fn}
      path={path}
      count={count}
      values={specValues}
      selected={valuesFor(filters, fn.id, path)}
      onToggle={(value) => onToggleValue(fn.id, path, value)}
      sorted={sort?.functionId === fn.id && sort.controlPath === path ? sort.dir : null}
      onSort={(dir) => onSort(dir && { functionId: fn.id, controlPath: path, dir })}
      pin={pinState(columnId)}
      onHide={() => {
        onHide(columnId);
        onClose();
      }}
      onClose={onClose}
    />
  );
}
