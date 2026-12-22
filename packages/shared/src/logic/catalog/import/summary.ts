/** Counts and short lists about an import, and the fingerprint of a preview. */
import type {
  CatalogImportChangeDTO,
  CatalogImportSummaryKind,
  CatalogImportSummaryLineDTO,
} from '../../../dto-catalog-import';
import type { CatalogImportDecisions } from '../../../schemas/catalog-import';
import type { CatalogImportComparison } from './types';

/** One state of the catalog. */
export interface CatalogRevision {
  /** The newest id of `catalog_changes`; null when there is none. */
  lastChangeId: number | null;
  /** How many there are: a slower change can be saved later with a lower id. */
  changeCount: number;
  /** The newest id of `catalog_imports`: an import that only remembers a file has no history. */
  lastImportId: number | null;
}

/** Stands for one file (its `sha256`) and one state of the catalog. */
export function catalogImportFingerprint(
  sha256: string,
  { lastChangeId, changeCount, lastImportId }: CatalogRevision,
): string {
  return [sha256, lastChangeId ?? 'none', changeCount, lastImportId ?? 'none'].join(':');
}

/** Answers the person gave, for "1 choice made". */
export function countCatalogImportChoices(decisions: CatalogImportDecisions): number {
  return Object.values(decisions).reduce((sum, list) => sum + list.length, 0);
}

type Where = CatalogImportSummaryLineDTO['where'][number];

/** The line a change is counted in, and what it names. */
function summaryOf(change: CatalogImportChangeDTO): { kind: CatalogImportSummaryKind } & Where {
  switch (change.kind) {
    case 'function':
      return { kind: 'functions_added', text: change.name, modelId: null };
    case 'size':
      return { kind: 'sizes_added', text: String(change.size), modelId: null };
    case 'ids': {
      const kind = change.action === 'correct' ? 'sets_corrected' : 'sets_recorded';
      return { kind, text: change.classCode, modelId: change.modelId };
    }
    case 'reference':
      return { kind: 'references_changed', text: change.classCode, modelId: change.modelId };
    default:
      return { kind: MODEL_LINES[change.kind], text: change.code, modelId: change.modelId };
  }
}

const MODEL_LINES = {
  added: 'models_added',
  renamed: 'models_renamed',
  spec: 'spec_changed',
  market_status: 'market_status_changed',
  field: 'fields_changed',
} as const satisfies Partial<Record<CatalogImportChangeDTO['kind'], CatalogImportSummaryKind>>;

const ORDER: readonly CatalogImportSummaryKind[] = [
  'models_added',
  'models_renamed',
  'functions_added',
  'sizes_added',
  'sets_recorded',
  'sets_corrected',
  'references_changed',
  'spec_changed',
  'market_status_changed',
  'fields_changed',
  'models_missing',
];

/**
 * "What was imported". For the answer of a confirmed import, first put the ids of the added models
 * into `changes`, so that every line can be opened.
 */
export function summarizeCatalogImport({
  changes,
  warnings,
}: Pick<CatalogImportComparison, 'changes' | 'warnings'>): CatalogImportSummaryLineDTO[] {
  const lines = new Map<CatalogImportSummaryKind, CatalogImportSummaryLineDTO>();
  const count = (kind: CatalogImportSummaryKind, { text, modelId }: Where) => {
    const line = lines.get(kind) ?? { kind, count: 0, where: [] };
    line.count += 1;
    if (!line.where.some((w) => w.text === text)) line.where.push({ text, modelId });
    lines.set(kind, line);
  };
  for (const change of changes) {
    const { kind, ...where } = summaryOf(change);
    count(kind, where);
  }
  for (const w of warnings) {
    if (w.kind === 'model_missing') count('models_missing', { text: w.code, modelId: w.modelId });
  }
  return ORDER.flatMap((kind) => lines.get(kind) ?? []);
}
