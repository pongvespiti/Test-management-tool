import { z } from 'zod';
import {
  CATALOG_LIMITS,
  MAX_CATALOG_CHANGE_POINT_FUNCTIONS,
  MAX_CATALOG_CORRECTION_CLASSES,
} from '../constants';
import { CATALOG_CHANGE_DECISIONS, CATALOG_CONTROL_PATHS } from '../enums';
import {
  catalogChangePointListProblem,
  catalogChangePointProblems,
  type CatalogChangePointListProblem,
} from '../logic/catalog/change-points';
import { catalogReasonSchema, catalogTextSchema } from './catalog-sets';
import { idSchema } from './common';

const isUnique = (values: readonly unknown[]) => new Set(values).size === values.length;

const touchedFunction = z.object({
  functionId: idSchema,
  /** Kept once each, in the order of `CATALOG_CONTROL_PATHS`. */
  controlPaths: z
    .array(z.enum(CATALOG_CONTROL_PATHS))
    .min(1, 'Choose App, Remote or both')
    .transform((chosen) => CATALOG_CONTROL_PATHS.filter((path) => chosen.includes(path))),
});

const pointFields = z.object({
  text: catalogTextSchema(CATALOG_LIMITS.maxChangePointText),
  decision: z.enum(CATALOG_CHANGE_DECISIONS),
  reason: catalogReasonSchema,
  functions: z
    .array(touchedFunction)
    .max(MAX_CATALOG_CHANGE_POINT_FUNCTIONS)
    .refine((v) => isUnique(v.map((f) => f.functionId)), { message: 'A function is named twice' }),
});

const namesFunctions = (point: z.infer<typeof pointFields>) =>
  !catalogChangePointProblems(point).includes('functions');
const NO_FUNCTION = { message: 'Test again needs at least one function', path: ['functions'] };

const LIST_MESSAGES: Record<CatalogChangePointListProblem, string> = {
  nothing_chosen: 'Add a change point or tick that nothing changed',
  both_chosen: 'Nothing changed cannot be ticked together with a change point',
  too_many: `At most ${CATALOG_LIMITS.maxChangePoints} change points`,
};

/** Points and "Nothing changed in the unit" exclude each other, and one of them is needed. */
function checkList(
  { points, nothingChanged }: { points: readonly unknown[]; nothingChanged: boolean },
  ctx: z.RefinementCtx,
): void {
  const problem = catalogChangePointListProblem(points.length, nothingChanged);
  if (problem) ctx.addIssue({ code: 'custom', message: LIST_MESSAGES[problem], path: ['points'] });
}

/** What the person saw. */
const updatedAt = z.iso.datetime();
const nothingChanged = z.boolean().default(false);

/** `POST /catalog/configurations/:id/finalise`: Change to Final. */
export const finaliseCatalogSetSchema = z
  .object({
    points: z.array(pointFields.refine(namesFunctions, NO_FUNCTION)).default([]),
    nothingChanged,
    updatedAt,
    /** The classes the dialog named: all that use the set now, none for a previous set. */
    classIds: z
      .array(idSchema)
      .max(MAX_CATALOG_CORRECTION_CLASSES)
      .refine(isUnique, { message: 'A class is named twice' }),
  })
  .superRefine(checkList);
export type FinaliseCatalogSetInput = z.infer<typeof finaliseCatalogSetSchema>;

/** `PUT /catalog/configurations/:id/change-points`: the whole list, in its order. */
export const updateCatalogChangePointsSchema = z
  .object({
    points: z
      .array(
        pointFields
          // A stored point that stays; null = a new one. Stored ones that are not sent are withdrawn.
          .extend({ id: idSchema.nullable().default(null) })
          .refine(namesFunctions, NO_FUNCTION),
      )
      .refine((v) => isUnique(v.flatMap((p) => p.id ?? [])), {
        message: 'A change point is sent twice',
      })
      .default([]),
    nothingChanged,
    /** Why the list is edited; each point has its own reason besides. */
    reason: catalogReasonSchema,
    updatedAt,
  })
  .superRefine(checkList);
export type UpdateCatalogChangePointsInput = z.infer<typeof updateCatalogChangePointsSchema>;

/** `POST /catalog/configurations/:id/back-to-develop`. */
export const reopenCatalogSetSchema = z.object({ reason: catalogReasonSchema, updatedAt });
export type ReopenCatalogSetInput = z.infer<typeof reopenCatalogSetSchema>;
