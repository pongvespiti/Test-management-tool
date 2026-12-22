import {
  effectiveMarketStatus,
  type CatalogClassRefDTO,
  type CatalogMarketStatus,
  type CatalogModelDTO,
} from '@tmt/shared';

/** Value of the choice "Same as the model" in a select (an empty value is not allowed there). */
export const SAME_AS_MODEL = 'as-model';
export type ClassStatusChoice = CatalogMarketStatus | typeof SAME_AS_MODEL;

export const classStatusOf = (choice: ClassStatusChoice): CatalogMarketStatus | null =>
  choice === SAME_AS_MODEL ? null : choice;

export const classesInUse = <T extends CatalogClassRefDTO>(classes: readonly T[]): T[] =>
  classes.filter((c) => !c.retiredAt);
export const retiredClasses = <T extends CatalogClassRefDTO>(classes: readonly T[]): T[] =>
  classes.filter((c) => c.retiredAt);

/** The classes in use for the status card: those that follow the model, and those set on their own. */
export function classStatusSummary(model: Pick<CatalogModelDTO, 'marketStatus' | 'classes'>): {
  asModel: CatalogClassRefDTO[];
  own: { cls: CatalogClassRefDTO; status: CatalogMarketStatus }[];
} {
  const inUse = classesInUse(model.classes);
  return {
    asModel: inUse.filter((c) => c.marketStatus === null),
    own: inUse
      .filter((c) => c.marketStatus !== null)
      .map((cls) => ({ cls, status: effectiveMarketStatus(model, cls) })),
  };
}

export const sizesText = (classes: readonly { size: number }[]): string =>
  classes.map((c) => c.size).join(', ');
