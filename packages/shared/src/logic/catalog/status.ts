import type { CatalogMarketStatus } from '../../enums';

/** Market status that counts for a class: its own, otherwise that of the model. */
export function effectiveMarketStatus(
  model: { marketStatus: CatalogMarketStatus },
  cls: { marketStatus: CatalogMarketStatus | null },
): CatalogMarketStatus {
  return cls.marketStatus ?? model.marketStatus;
}

/** Classes to name below the status of the model: in use and with another status than the model. */
export function classesWithOtherStatus<
  C extends { marketStatus: CatalogMarketStatus | null; retiredAt: string | null },
>(model: { marketStatus: CatalogMarketStatus; classes: readonly C[] }): C[] {
  return model.classes.filter(
    (c) => c.retiredAt === null && effectiveMarketStatus(model, c) !== model.marketStatus,
  );
}
