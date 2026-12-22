/** Links in function cells: they go to the manual link of the model, never to a value. */
import { CATALOG_LIMITS, isCatalogManualUrl } from '@tmt/shared';

const WEB_LINK = /https?:\/\/[^\s"<>]+/gi;
/** Another kind of link, or a web address without `http`. */
const OTHER_LINK = /^(www\.|[a-z][a-z0-9+.-]*:\/\/|(mailto|javascript|data|file):|\\\\)/i;

/** The links of a cell: where it links to, else those in its text. Empty = it has none. */
export function linksInCell(text: string, target: string | null): string[] {
  if (target !== null && target.trim() !== '') return [target.trim()];
  const found = text.match(WEB_LINK);
  if (found) return found.map((url) => url.replace(/[.,;]+$/, ''));
  return OTHER_LINK.test(text) ? [text] : [];
}

export interface FoundLink {
  row: number;
  url: string;
}

/** The first link that may be opened counts; `refused`: the others, each one once. */
export function chooseManualLink(links: readonly FoundLink[]): {
  /** Undefined = links, but none that may be opened. */
  manualUrl: string | undefined;
  refused: FoundLink[];
} {
  const distinct = links.filter((l, i) => links.findIndex((x) => x.url === l.url) === i);
  const chosen = distinct.find(
    ({ url }) => isCatalogManualUrl(url) && url.length <= CATALOG_LIMITS.maxManualUrl,
  );
  return {
    manualUrl: chosen?.url ?? (distinct.length === 0 ? '' : undefined),
    refused: distinct.filter((l) => l !== chosen),
  };
}
