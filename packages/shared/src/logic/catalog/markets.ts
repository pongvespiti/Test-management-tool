import { CATALOG_LIMITS } from '../../constants';

const MARKET_CODE = new RegExp(
  `^[A-Za-z0-9]{${CATALOG_LIMITS.minMarketCode},${CATALOG_LIMITS.maxMarketCode}}$`,
);

/** Order of codes and names that may hold numbers: `Gen 3` before `Gen 10`. */
const byText = new Intl.Collator('en', { numeric: true, sensitivity: 'base' }).compare;

export function normalizeMarketCode(raw: string): string {
  return raw.trim().toUpperCase();
}

/** 2 to 10 letters or digits. */
export function isMarketCode(raw: string): boolean {
  return MARKET_CODE.test(raw.trim());
}

/** True when a market is named twice, whatever the letter case. */
export function hasDuplicateMarkets(markets: readonly string[]): boolean {
  return new Set(markets.map(normalizeMarketCode)).size !== markets.length;
}

/** Stored form of the markets of one model: upper case, in alphabetical order. */
export function normalizeMarkets(markets: readonly string[]): string[] {
  return markets.map(normalizeMarketCode).toSorted(byText);
}

/** Markets already used by a model, in alphabetical order (there is no fixed list). */
export function catalogMarketChoices(models: readonly { markets: readonly string[] }[]): string[] {
  return [...new Set(models.flatMap((m) => m.markets))].toSorted(byText);
}

/** Gens already used by a model, in reading order (there is no fixed list). */
export function catalogGenChoices(models: readonly { gen: string }[]): string[] {
  return [...new Set(models.map((m) => m.gen))].toSorted(byText);
}
