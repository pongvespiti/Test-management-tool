'use client';

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';

export interface UndoOffered {
  /** What may be taken back; only the last thing done is offered. */
  kind: 'save' | 'bulk';
  message: string;
  onUndo: () => void;
  /** How long the button is shown. */
  millis: number;
}

interface UndoOfferContextValue {
  current: UndoOffered | null;
  offer: (next: UndoOffered) => void;
  /** Offers again what could not be done, unless something newer is offered by now. */
  offerAgain: (next: UndoOffered) => void;
  clear: (kind?: UndoOffered['kind']) => void;
}

const UndoOfferContext = createContext<UndoOfferContextValue | null>(null);

/** Holds the offer at page level, so it outlives the case panel and the kind of bar shown. */
export function UndoOfferProvider({ children }: { children: ReactNode }) {
  const [current, setCurrent] = useState<UndoOffered | null>(null);
  const offer = useCallback((next: UndoOffered) => setCurrent(next), []);
  const offerAgain = useCallback((next: UndoOffered) => setCurrent((cur) => cur ?? next), []);
  const clear = useCallback(
    (kind?: UndoOffered['kind']) => setCurrent((cur) => (kind && cur?.kind !== kind ? cur : null)),
    [],
  );
  useEffect(() => {
    if (!current) return;
    const timer = window.setTimeout(() => setCurrent(null), current.millis);
    return () => window.clearTimeout(timer);
  }, [current]);
  const value = useMemo(
    () => ({ current, offer, offerAgain, clear }),
    [current, offer, offerAgain, clear],
  );
  return <UndoOfferContext.Provider value={value}>{children}</UndoOfferContext.Provider>;
}

export const useUndoOffer = () => useContext(UndoOfferContext);
