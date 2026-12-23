import type { CatalogControlPath, CatalogSpecValue, CatalogValueSort } from '@tmt/shared';
import { Ban, CircleHelp, Eye, SlidersHorizontal, type LucideIcon } from 'lucide-react';

/**
 * Words and icon of each spec value (the values themselves come from `/options`). `short` is for the
 * narrow cells of the matrix.
 */
export const SPEC_VALUE_TEXTS: Record<
  CatalogSpecValue,
  { label: string; short: string; icon: LucideIcon }
> = {
  read_write: { label: 'Read/Write', short: 'R/W|spec', icon: SlidersHorizontal },
  read_only: { label: 'Read only', short: 'Read|spec', icon: Eye },
  not_supported: { label: 'Not supported', short: 'None|spec', icon: Ban },
  unknown: { label: 'Spec not known', short: 'Blank|spec', icon: CircleHelp },
};

/** The two orders of the matrix by the values of a function. */
export const VALUE_SORT_TEXTS: Record<CatalogValueSort['dir'], string> = {
  asc: 'Read/Write first',
  desc: 'Spec not known first',
};

/** Words of each control path, as they stand in headings, buttons and the names of cells. */
export const CONTROL_PATH_TEXTS: Record<
  CatalogControlPath,
  {
    /** Column heading. */
    column: string;
    /** Button of the matrix. */
    toggle: string;
    /** Beside a tick box that has the function next to it. */
    short: string;
    /** One cell of a function, with `{name}`. */
    cell: string;
    /** Before the value in a panel. */
    line: string;
    /** Heading over the function columns of the matrix. */
    header: string;
  }
> = {
  app: {
    column: 'Spec, via app',
    toggle: 'Via app',
    short: 'App|path',
    cell: '{name} via app',
    line: 'Spec via app',
    header: 'Unit functions via app',
  },
  remote: {
    column: 'Spec, via remote',
    toggle: 'Via remote',
    short: 'Remote|path',
    cell: '{name} via remote',
    line: 'Spec via remote',
    header: 'Unit functions via remote',
  },
};
