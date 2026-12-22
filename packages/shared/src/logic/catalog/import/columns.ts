/** Which function each column of the workbook stands for. */
import { CATALOG_LIMITS } from '../../../constants';
import type { CatalogImportHeaderDTO } from '../../../dto-catalog-import';
import type { CatalogImportDecisions } from '../../../schemas/catalog-import';
import { catalogFunctionKey, placeCatalogFunction } from '../functions';
import { CatalogImportAnswers, noFindings, type CatalogImportFindings } from './answers';
import type {
  CatalogImportFunctionWrite,
  CatalogImportHeaderWrite,
  CatalogImportReadColumn,
  CatalogImportState,
} from './types';
import type { CatalogWorkbookColumn } from './workbook';

export interface CatalogImportColumns extends CatalogImportFindings {
  headers: CatalogImportHeaderDTO[];
  /** By header key. */
  read: Map<string, CatalogImportReadColumn>;
  functionIdsInFile: number[];
  writes: { functions: CatalogImportFunctionWrite[]; headers: CatalogImportHeaderWrite[] };
}

type StoredFunction = CatalogImportState['functions'][number];

function canAdd({ groupName, name }: CatalogWorkbookColumn): boolean {
  return (
    groupName !== '' &&
    name !== '' &&
    groupName.length <= CATALOG_LIMITS.maxFunctionGroup &&
    name.length <= CATALOG_LIMITS.maxFunctionName
  );
}

function headerQuestion(column: CatalogWorkbookColumn): CatalogImportHeaderDTO {
  const { headerKey, groupName, name, markCount } = column;
  const possible = canAdd(column);
  const suggestion = markCount === 0 ? 'ignore' : possible ? 'add' : null;
  return { headerKey, groupName, name, markCount, suggestion, canAdd: possible };
}

/**
 * A function whose own group and name it is comes first, also a retired one; then the header as it
 * is remembered; then the person says it. Every column that was decided is remembered, so a later
 * rename of the function does not make it unknown again. Only a column that was ignored while it
 * was empty is asked about once more, when it has marks.
 */
export function resolveCatalogColumns(
  columns: readonly CatalogWorkbookColumn[],
  state: Pick<CatalogImportState, 'functions' | 'headers'>,
  decisions: CatalogImportDecisions['headers'],
): CatalogImportColumns {
  const byName = new Map(state.functions.map((f) => [catalogFunctionKey(f.groupName, f.name), f]));
  const byId = new Map(state.functions.map((f) => [f.id, f]));
  const remembered = new Map(state.headers.map((h) => [h.headerKey, h]));
  const answers = new CatalogImportAnswers('headers', decisions, (d) => d.headerKey);

  const found: CatalogImportColumns = {
    ...noFindings(),
    headers: [],
    read: new Map(),
    functionIdsInFile: [],
    writes: { functions: [], headers: [] },
  };
  /** The column that is read for a function. */
  const readFor = new Map<number, CatalogWorkbookColumn>();

  const read = (column: CatalogWorkbookColumn, fn: StoredFunction) => {
    const { headerKey, groupName, name } = column;
    if (fn.retired) {
      found.warnings.push({
        kind: 'function_retired',
        modelId: null,
        functionId: fn.id,
        groupName: fn.groupName,
        name: fn.name,
      });
      return;
    }
    const other = readFor.get(fn.id);
    if (other) {
      found.warnings.push({
        kind: 'function_twice',
        modelId: null,
        groupName,
        name,
        readGroupName: other.groupName,
        readName: other.name,
      });
      return;
    }
    readFor.set(fn.id, column);
    found.read.set(headerKey, { headerKey, functionId: fn.id, functionName: fn.name });
    if (remembered.get(headerKey)?.functionId !== fn.id) {
      found.writes.headers.push({ headerKey, target: 'function', functionId: fn.id });
    }
  };

  const unknown: CatalogWorkbookColumn[] = [];
  const known: { column: CatalogWorkbookColumn; fn: StoredFunction }[] = [];
  for (const column of columns) {
    const own = byName.get(column.headerKey);
    const header = remembered.get(column.headerKey);
    const fn = header?.functionId ? byId.get(header.functionId) : undefined;
    // Ignored while it was empty is no decision about the marks it has now.
    const ignored = header?.functionId === null && !(header.ignoredEmpty && column.markCount > 0);
    if (own) read(column, own);
    else if (fn) known.push({ column, fn });
    else if (!ignored) unknown.push(column);
  }
  for (const { column, fn } of known) read(column, fn);
  found.functionIdsInFile = [...readFor.keys()];

  /** All functions with those added so far, for the place of the next one. */
  const placed: Parameters<typeof placeCatalogFunction>[0][number][] = [...state.functions];
  for (const column of unknown) {
    const { headerKey, groupName, name, markCount } = column;
    const question = headerQuestion(column);
    found.headers.push(question);
    const answer = answers.take(headerKey);
    const refuse = (problem: 'missing' | 'not_possible' | 'function_taken') =>
      found.problems.push({ list: 'headers', key: headerKey, problem });
    if (!answer) refuse('missing');
    const action = answer?.action ?? question.suggestion;
    if (action === 'ignore') {
      found.writes.headers.push({ headerKey, target: 'ignored', empty: markCount === 0 });
    } else if (action === 'add') {
      if (!question.canAdd) {
        refuse('not_possible');
        continue;
      }
      const place = placeCatalogFunction(placed, groupName);
      placed.push(place);
      found.writes.functions.push({ headerKey, name, ...place });
      found.writes.headers.push({ headerKey, target: 'added' });
      found.read.set(headerKey, { headerKey, functionId: null, functionName: name });
      found.changes.push({ kind: 'function', groupName: place.groupName, name });
    } else if (answer?.action === 'same_as') {
      const fn = byId.get(answer.functionId);
      if (!fn || fn.retired) refuse('not_possible');
      else if (readFor.has(fn.id)) refuse('function_taken');
      else read(column, fn);
    }
  }
  found.problems.push(...answers.notAsked());
  return found;
}
