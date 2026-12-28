/** The list of server features. */
import { normalizeCatalogName } from './functions';

/** `name_key`: decides which features are the same, in any letter case. */
export const serverFeatureKey = (name: string): string => normalizeCatalogName(name).toLowerCase();

type Ordered = { sortOrder: number; id: number };

/** The order of every list and table. */
export const compareServerFeatures = (a: Ordered, b: Ordered): number =>
  a.sortOrder - b.sortOrder || a.id - b.id;

/** A new feature goes to the end; `features` = all of them, retired ones included. */
export const nextServerFeatureOrder = (features: readonly { sortOrder: number }[]): number =>
  Math.max(0, ...features.map((f) => f.sortOrder)) + 1;
