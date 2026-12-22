/**
 * The hyperlinks of a workbook, read from its parts: ExcelJS drops the link of a merged cell,
 * because Excel writes it for the whole range.
 */
import JSZip from 'jszip';
import { parseRels, relsPathFor, resolveTarget } from '../../export/package';
import { getAttr, unescapeXml } from '../../export/xml';
import { parseRange, type MergeRange } from '../grid';

export interface CatalogLink extends MergeRange {
  target: string;
}

const CELLS = /^[A-Z]{1,3}\d+(:[A-Z]{1,3}\d+)?$/;
const WORKBOOK = 'xl/workbook.xml';

const elements = (xml: string, name: string): string[] =>
  [...xml.matchAll(new RegExp(`<(?:\\w+:)?${name}\\b([^>]*)>`, 'g'))].map((m) => m[1]!);

/** Links to another place than the workbook itself, by sheet name. */
export async function readWorkbookLinks(buffer: Buffer): Promise<Map<string, CatalogLink[]>> {
  const zip = await JSZip.loadAsync(buffer);
  const text = async (path: string) => (await zip.file(path)?.async('string')) ?? '';
  const rels = async (path: string) =>
    new Map(parseRels(await text(relsPathFor(path))).map((r) => [r.id, r.target]));

  const parts = await rels(WORKBOOK);
  const links = new Map<string, CatalogLink[]>();
  for (const sheet of elements(await text(WORKBOOK), 'sheet')) {
    const target = parts.get(getAttr(sheet, 'r:id') ?? '');
    if (target === undefined) continue;
    const path = resolveTarget(WORKBOOK, target);
    const targets = await rels(path);
    const found = elements(await text(path), 'hyperlink').flatMap((link): CatalogLink[] => {
      const url = targets.get(getAttr(link, 'r:id') ?? '');
      const ref = getAttr(link, 'ref');
      if (!url || !ref || !CELLS.test(ref)) return [];
      const place = unescapeXml(getAttr(link, 'location') ?? '');
      return [{ ...parseRange(ref), target: place === '' ? url : `${url}#${place}` }];
    });
    links.set(unescapeXml(getAttr(sheet, 'name') ?? ''), found);
  }
  return links;
}
