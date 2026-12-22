'use client';

import { useEffect, useState } from 'react';
import { useHiddenColumns } from '@/hooks/use-hidden-columns';
import { usePinnedColumns } from '@/hooks/use-pinned-columns';
import { useStoredChoice } from '@/hooks/use-stored-choice';
import { DEFAULT_PINS } from './matrix-columns';

const HIDDEN_KEY = 'tmt:matrixHiddenColumns';
const PINNED_KEY = 'tmt:matrixPinnedColumns';
const DENSITY_KEY = 'tmt:matrixDensity';
export const MATRIX_DENSITIES = ['compact', 'comfortable'] as const;
export type MatrixDensity = (typeof MATRIX_DENSITIES)[number];

/** How the table is shown, remembered per browser: row height, hidden and pinned columns. */
export function useMatrixView() {
  const columns = useHiddenColumns(HIDDEN_KEY);
  const pins = usePinnedColumns(PINNED_KEY, DEFAULT_PINS);
  const [density, setDensity] = useStoredChoice(DENSITY_KEY, MATRIX_DENSITIES, 'compact');
  // Runs after the hooks above have read what is stored, in the same render as their values: the
  // table waits for it, so that it does not jump and can go back to its scroll position.
  const [ready, setReady] = useState(false);
  // eslint-disable-next-line react-hooks/set-state-in-effect -- once, after the stored choices
  useEffect(() => setReady(true), []);

  return {
    ready,
    density,
    setDensity,
    hidden: columns.hidden,
    toggleHidden: columns.toggle,
    setHidden: columns.setMany,
    pinned: pins.pinned,
    togglePin: pins.toggle,
    changed: columns.hidden.size > 0 || pins.changed || density !== 'compact',
    reset: () => {
      columns.showAll();
      pins.reset();
      setDensity('compact');
    },
  };
}

export type MatrixView = ReturnType<typeof useMatrixView>;
