'use client';

import { createContext, useContext, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import type { BarMessage } from './message-line';

export interface RunBarContextValue {
  /** The bar of the page frame; null until it is on the screen. */
  slot: HTMLElement | null;
  /** Every case is tested and the run has no judgement: the bar asks for it. */
  judging: boolean;
  /** What the page has to say in the message line, after what the form says. */
  messages: BarMessage[];
  /** Back to the result bar for the case on screen. */
  onEditCase: () => void;
}

const RunBarContext = createContext<RunBarContextValue | null>(null);
export const RunBarProvider = RunBarContext.Provider;
export const useRunBar = () => useContext(RunBarContext);

/** Draws into the bar of the page frame; without a frame (a panel on its own) where it stands. */
export function InBar({ children }: { children: ReactNode }) {
  const bar = useRunBar();
  if (!bar) return children;
  return bar.slot ? createPortal(children, bar.slot) : null;
}
