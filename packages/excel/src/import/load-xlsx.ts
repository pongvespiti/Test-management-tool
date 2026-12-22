/**
 * Loads an `.xlsx` file with ExcelJS without the parts in which a file of a few kilobytes can keep
 * the server busy for ever: ExcelJS makes every cell of a merged range, of a named range and of a
 * range with a drop-down list, and every column up to the last one that is described.
 */
import { ExcelJS, type Worksheet } from '../cjs';
import { ImportFormatError } from './errors';
import {
  cellsOf,
  Grid,
  MAX_IMPORT_COLS,
  MAX_IMPORT_ROWS,
  parseRange,
  type MergeRange,
} from './grid';
import { listZipEntries, looksLikeZip, readZipEntry } from './zip-guard';

/** Merged cells of one sheet, within the rows and columns that are read. */
const MAX_MERGED_CELLS = 500_000;
/**
 * Most XML tags of a file; a filled cell has four. ExcelJS holds the whole workbook in memory: this
 * many take about 1 GB, and a file of a few megabytes can have many more.
 */
const MAX_TAGS = 6_000_000;

/** Nobody needs them. */
const UNREAD_PARTS = { ignoreNodes: ['dataValidations', 'cols'] };

export interface LoadedSheet {
  ws: Worksheet;
  merges: MergeRange[];
}

/** The part of the ExcelJS model that is changed before ExcelJS makes the sheets of it. */
interface LoadedModel {
  worksheets: { id: number; mergeCells?: string[] }[];
  definedNames: unknown[];
}

/** Throws an `ImportFormatError` for a file that is no workbook or too large. */
export async function loadXlsx(buffer: Buffer): Promise<LoadedSheet[]> {
  await assertXlsx(buffer);
  const wb = new ExcelJS.Workbook();
  const merges = new Map<number, MergeRange[]>();
  const { set } = Object.getOwnPropertyDescriptor(ExcelJS.Workbook.prototype, 'model')!;
  Object.defineProperty(wb, 'model', {
    set(model: LoadedModel) {
      for (const sheet of model.worksheets) {
        merges.set(sheet.id, readMerges(sheet.mergeCells ?? []));
        sheet.mergeCells = [];
      }
      set!.call(wb, { ...model, definedNames: [] });
    },
  });
  try {
    // ExcelJS's typings expect its own Buffer type; a Node Buffer is what it actually reads.
    await wb.xlsx.load(buffer as unknown as Parameters<typeof wb.xlsx.load>[0], UNREAD_PARTS);
  } catch (error) {
    if (error instanceof ImportFormatError) throw error;
    throw new ImportFormatError(
      'CORRUPT_FILE',
      'The workbook could not be read — is it a valid .xlsx file?',
    );
  }
  return wb.worksheets.map((ws) => ({ ws, merges: merges.get(ws.id) ?? [] }));
}

/** It is an archive with a workbook, no entry unpacks to more than the archive says, and it fits. */
async function assertXlsx(buffer: Buffer): Promise<void> {
  const entries = looksLikeZip(buffer) ? listZipEntries(buffer) : [];
  if (!entries.some(({ name }) => name.toLowerCase() === 'xl/workbook.xml')) {
    throw new ImportFormatError('CORRUPT_FILE', 'The file is not a valid .xlsx workbook');
  }
  let tags = 0;
  for (const entry of entries) {
    tags += countTags(await readZipEntry(buffer, entry));
    if (tags > MAX_TAGS) {
      throw new ImportFormatError('FILE_TOO_LARGE', 'The workbook is too large to import');
    }
  }
}

function countTags(part: Buffer): number {
  let count = 0;
  for (let i = 0; i < part.length; i++) if (part[i] === 0x3c) count++;
  return count;
}

/** The merged ranges that begin in the part that is read. Excel refuses ranges that overlap. */
function readMerges(refs: readonly string[]): MergeRange[] {
  const seen = new Set<number>();
  return refs.flatMap((ref) => {
    const range = parseRange(ref);
    for (const [r, c] of cellsOf(range)) {
      if (seen.has(Grid.key(r, c))) throw new Error(`Merged twice: ${ref}`);
      if (seen.size >= MAX_MERGED_CELLS) {
        throw new ImportFormatError('FILE_TOO_LARGE', 'The workbook has too many merged cells');
      }
      seen.add(Grid.key(r, c));
    }
    return range.top <= MAX_IMPORT_ROWS && range.left <= MAX_IMPORT_COLS ? [range] : [];
  });
}
