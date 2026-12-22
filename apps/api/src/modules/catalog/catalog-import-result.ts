import {
  catalogCodeKey,
  catalogRefNo,
  summarizeCatalogImport,
  type CatalogImportChangeDTO,
  type CatalogImportComparison,
  type CatalogImportDiffDTO,
  type CatalogImportWarningDTO,
} from '@tmt/shared';

/** What is kept of an import: with the ids that the added models got, so that they can be opened. */
export function catalogImportDiff(
  { changes, warnings }: Pick<CatalogImportComparison, 'changes' | 'warnings'>,
  added: readonly { id: number; code: string; refNo: number }[],
): CatalogImportDiffDTO {
  const byCode = new Map(added.map((m) => [catalogCodeKey(m.code), m]));
  const addedModel = (about: CatalogImportChangeDTO | CatalogImportWarningDTO) =>
    'code' in about && about.modelId === null ? byCode.get(catalogCodeKey(about.code)) : undefined;
  const named = {
    changes: changes.map((c) => {
      const model = addedModel(c);
      return model ? { ...c, modelId: model.id, refNo: catalogRefNo(model.refNo) } : c;
    }),
    warnings: warnings.map((w) => {
      const model = addedModel(w);
      return model ? { ...w, modelId: model.id } : w;
    }),
  };
  return { summary: summarizeCatalogImport(named), ...named };
}
