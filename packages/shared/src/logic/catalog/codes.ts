/** Codes of the product catalog: AC models (`ACU**X`), their classes (`ACU25X`) and reference numbers. */

/** Stands for the size in a model code. */
export const CATALOG_SIZE_MARK = '**';

const MODEL_CODE = /^[A-Za-z0-9/-]*\*\*[A-Za-z0-9/-]*$/;

/** The code as it is stored and shown: trimmed, upper case. */
export function normalizeCatalogCode(raw: string): string {
  return raw.trim().toUpperCase();
}

/** Letters, digits, `-` and `/` with exactly one `**`, and at least one letter or digit. */
export function isCatalogModelCode(raw: string): boolean {
  // Tested before the case changes: upper case turns some foreign letters into plain ones.
  const code = raw.trim();
  return MODEL_CODE.test(code) && /[A-Za-z0-9]/.test(code);
}

/** Decides which codes are the same: upper case without white space, `-` and `/`. */
export function catalogCodeKey(code: string): string {
  return code.toUpperCase().replace(/[\s/-]/g, '');
}

/** `ACU**X` and 25 → `ACU25X`. */
export function catalogClassCode(modelCode: string, size: number): string {
  return modelCode.replace(CATALOG_SIZE_MARK, String(size));
}

/** Reference number as people see it: 1 → `FAM-01`, 100 → `FAM-100`. */
export function catalogRefNo(n: number): string {
  return `FAM-${String(n).padStart(2, '0')}`;
}

// One collator for all: `localeCompare` is slow with a thousand units.
const collator = new Intl.Collator('en', { numeric: true });

/** The order of codes and IDs in every list: numbers in them by their value. */
export const compareCatalogText = (a: string, b: string): number => collator.compare(a, b);

export const compareCatalogCodes = (a: { code: string }, b: { code: string }): number =>
  compareCatalogText(a.code, b.code);
