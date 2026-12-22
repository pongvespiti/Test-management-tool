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
import { isValid, parseISO } from 'date-fns';
import { relativeTimeText } from '@/lib/relative-time';
import { TH } from './th';
import { getCurrentLocale, setCurrentLocale } from './current';

export const LOCALES = ['en', 'th'] as const;
export type Locale = (typeof LOCALES)[number];

export const LOCALE_LABELS: Record<Locale, string> = { en: 'English', th: 'ภาษาไทย' };

const STORAGE_KEY = 'tmt.locale';

/** Values filled into the `{name}` marks of a text. */
/** Like a React child: missing values (`undefined`, `null`, `false`) show as nothing. */
export type TextValues = Readonly<Record<string, string | number | boolean | null | undefined>>;

/**
 * `Open|menu`: the lowercase words after a `|` tell apart two English texts that are the same
 * word (the status "Open" and the menu item "Open"); they are never shown.
 */
const withoutContext = (text: string) => text.replace(/\|[a-z ]+$/, '');

/**
 * Text in the chosen language; text that has no translation is returned unchanged. `{name}` marks
 * in the text are replaced by `values.name`, in English as well as in Thai.
 */
export function translate(locale: Locale, text: string, values?: TextValues): string {
  const base = locale === 'th' ? (TH[text] ?? withoutContext(text)) : withoutContext(text);
  if (!values) return base;
  return base.replace(/\{(\w+)\}/g, (mark, name: string) =>
    name in values ? shown(values[name]) : mark,
  );
}

function shown(value: TextValues[string]): string {
  return value === undefined || value === null || typeof value === 'boolean' ? '' : String(value);
}

/** `translate` in the language in use; for text shown by plain functions such as toasts. */
export function translateNow(text: string, values?: TextValues): string {
  return translate(getCurrentLocale(), text, values);
}

function readStored(): Locale | null {
  try {
    const value = window.localStorage.getItem(STORAGE_KEY);
    return LOCALES.find((l) => l === value) ?? null;
  } catch {
    return null; // private window or blocked storage: the choice just is not remembered
  }
}

function store(locale: Locale): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, locale);
  } catch {
    /* not remembered */
  }
}

interface LocaleValue {
  locale: Locale;
  setLocale: (locale: Locale) => void;
}

const LocaleContext = createContext<LocaleValue>({ locale: 'en', setLocale: () => undefined });

/** The language of the whole app; remembered per browser. English until chosen. */
export function LocaleProvider({ children }: { children: ReactNode }) {
  const [locale, setLocaleState] = useState<Locale>('en');

  // Read after mount so the first render matches the server's.
  useEffect(() => {
    const stored = readStored();
    if (stored) {
      setCurrentLocale(stored); // before the re-render, so plain helpers already speak the new language
      // eslint-disable-next-line react-hooks/set-state-in-effect -- browser-only value, unknown while rendering on the server
      setLocaleState(stored);
    }
  }, []);
  useEffect(() => {
    document.documentElement.lang = locale;
    setCurrentLocale(locale);
  }, [locale]);

  const setLocale = useCallback((next: Locale) => {
    setCurrentLocale(next); // before the re-render, so plain helpers already speak the new language
    setLocaleState(next);
    store(next);
  }, []);
  const value = useMemo(() => ({ locale, setLocale }), [locale, setLocale]);
  return <LocaleContext.Provider value={value}>{children}</LocaleContext.Provider>;
}

export const useLocale = () => useContext(LocaleContext);

/** `3 days ago` / `3 วันที่แล้ว` in the chosen language. */
export function useRelativeTime(): (iso: string) => string {
  const { locale } = useLocale();
  return useCallback(
    (iso: string) => {
      const d = parseISO(iso);
      if (!isValid(d)) return '—';
      return relativeTimeText(d, Date.now(), (text, values) => translate(locale, text, values));
    },
    [locale],
  );
}

/** What `useT()` gives: for plain helpers that are handed `t` by a component. */
export type TFunction = (text: string, values?: TextValues) => string;

/** `t('Defects')` → "ข้อบกพร่อง" in Thai. */
export function useT(): TFunction {
  const { locale } = useLocale();
  return useCallback(
    (text: string, values?: TextValues) => translate(locale, text, values),
    [locale],
  );
}
