/** The marks of a function cell. */
import type { CatalogSpecValue } from '@tmt/shared';

/**
 * Each mark with the characters that look the same (Greek, Cyrillic, symbols). A zero, a filled or a
 * double circle and a dash are not among them: they may mean something else, so a person is told.
 */
const MARKS: readonly (readonly [Exclude<CatalogSpecValue, 'unknown'>, string])[] = [
  ['read_write', 'OoＯｏ\u039f\u03bf\u041e\u043e○◯〇⚪⭕'],
  ['not_supported', 'XxＸｘ\u03a7\u03c7\u0425\u0445×✕✖✗✘╳⨯❌'],
  ['read_only', '△▲▵▴∆\u0394🔺'],
];

const VALUE_OF = new Map(
  MARKS.flatMap(([value, characters]) => [...characters].map((c) => [c, value] as const)),
);

/** The value of a cell text (`cleanText`): blank = `unknown`; null = another text. */
export function readCatalogMark(text: string): CatalogSpecValue | null {
  return text === '' ? 'unknown' : (VALUE_OF.get(text) ?? null);
}

export function isCatalogMark(text: string): boolean {
  return VALUE_OF.has(text);
}
