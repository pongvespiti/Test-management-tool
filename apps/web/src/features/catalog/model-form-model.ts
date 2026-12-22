import {
  createCatalogModelSchema,
  type CatalogFitment,
  type CatalogMarketStatus,
  type CatalogModelDTO,
  type CreateCatalogModelInput,
  type UpdateCatalogModelInput,
} from '@tmt/shared';
import { schemaErrors, type FlatErrors } from '@/lib/form-errors';

export interface ModelFormValues {
  code: string;
  markets: string[];
  marketStatus: CatalogMarketStatus | '';
  gen: string;
  remark: string;
  fitment: CatalogFitment;
  remoteCode: string;
  manualUrl: string;
  /** Only when adding: the classes to create with the model. */
  sizeIds: number[];
}

export const EMPTY_MODEL: ModelFormValues = {
  code: '',
  markets: [],
  marketStatus: '',
  gen: '',
  remark: '',
  fitment: 'unknown',
  remoteCode: '',
  manualUrl: '',
  sizeIds: [],
};

export const modelFormValues = (model: CatalogModelDTO): ModelFormValues => ({
  code: model.code,
  markets: [...model.markets],
  marketStatus: model.marketStatus,
  gen: model.gen,
  remark: model.remark ?? '',
  fitment: model.fitment,
  remoteCode: model.remoteCode ?? '',
  manualUrl: model.manualUrl ?? '',
  sizeIds: [],
});

/** Message per field; `markets.0` and the like belong to their field. */
export const modelFormErrors = (values: ModelFormValues): FlatErrors =>
  schemaErrors(createCatalogModelSchema, bodyOf(values), (path) => path.split('.')[0]!);

const bodyOf = (values: ModelFormValues) => ({
  ...values,
  marketStatus: values.marketStatus || undefined,
});

/** The request body as the server stores it (upper case codes, sorted markets). Checked before. */
export const toCreateBody = (values: ModelFormValues): CreateCatalogModelInput =>
  createCatalogModelSchema.parse(bodyOf(values));

export type ModelChanges = Omit<UpdateCatalogModelInput, 'updatedAt'>;
/** In the order of the form. */
export const MODEL_FIELDS = [
  'code',
  'gen',
  'markets',
  'marketStatus',
  'fitment',
  'remoteCode',
  'manualUrl',
  'remark',
] as const satisfies readonly (keyof ModelChanges)[];
export type ModelField = (typeof MODEL_FIELDS)[number];

const sameValue = (a: unknown, b: unknown): boolean =>
  JSON.stringify(a ?? null) === JSON.stringify(b ?? null);

/** Fields of `next` whose value differs from `model`. */
function changesFrom(model: CatalogModelDTO, next: ModelChanges): ModelChanges {
  const changed = MODEL_FIELDS.filter((f) => f in next && !sameValue(model[f], next[f]));
  return Object.fromEntries(changed.map((f) => [f, next[f] ?? null]));
}

/**
 * Only what the person changed since the form was opened, so saving never puts back the old value
 * of a field somebody else changed meanwhile.
 */
export function modelChanges(opened: CatalogModelDTO, values: ModelFormValues): ModelChanges {
  const { sizeIds: _sizeIds, ...body } = toCreateBody(values);
  // A field that was cleared is sent as null, not left out.
  const { remark = null, remoteCode = null, manualUrl = null } = body;
  return changesFrom(opened, { ...body, remark, remoteCode, manualUrl });
}

/** The fields somebody else changed since the form was opened. */
export const fieldsChangedByOthers = (
  opened: CatalogModelDTO,
  fresh: CatalogModelDTO,
): ModelField[] => MODEL_FIELDS.filter((f) => !sameValue(opened[f], fresh[f]));

/** The person's own changes put on top of the newest record ("Apply mine again"). */
export function applyMine(
  opened: CatalogModelDTO,
  fresh: CatalogModelDTO,
  values: ModelFormValues,
): { values: ModelFormValues; changes: ModelChanges } {
  const mine = modelChanges(opened, values);
  return {
    values: modelFormValues({ ...fresh, ...mine } as CatalogModelDTO),
    changes: changesFrom(fresh, mine),
  };
}
