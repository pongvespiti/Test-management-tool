'use client';

/** What the rows of the list need for ticking and Undo, without passing it through every level. */
import type { TeamRunDTO } from '@tmt/shared';
import { createContext, useContext } from 'react';
import type { Handouts } from './use-handouts';
import type { Ticks } from './use-ticks';

export interface Hand {
  /** False for a person who may only look. */
  canAssign: boolean;
  ticks: Ticks;
  handouts: Handouts;
  /** Ticks a run, or with Shift every run from the last one ticked. */
  tickRow: (run: TeamRunDTO, on: boolean, range: boolean) => void;
  /** "Assign" / "Change" of a row: ticks it and goes to "Find person". */
  assignRow: (run: TeamRunDTO) => void;
  openPerson: (userId: number) => void;
}

const HandContext = createContext<Hand | null>(null);

export const HandProvider = HandContext.Provider;

export function useHand(): Hand {
  const hand = useContext(HandContext);
  if (!hand) throw new Error('useHand needs a HandProvider');
  return hand;
}
