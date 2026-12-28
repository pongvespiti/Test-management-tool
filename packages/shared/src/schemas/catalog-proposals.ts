import { z } from 'zod';
import { CATALOG_LIMITS, MAX_CATALOG_CORRECTION_CLASSES } from '../constants';
import { CATALOG_ID_PLACES, CATALOG_PROPOSAL_KINDS } from '../enums';
import {
  catalogIdFields,
  catalogLabelSchema,
  catalogReasonSchema,
  catalogRecordStartSchema,
  hasAnyCatalogId,
  NO_CATALOG_ID,
} from './catalog-sets';
import { idSchema, paginationSchema, queryBool } from './common';

/** What the person saw. */
const updatedAt = z.iso.datetime();

/** A reason that may be left out; a text without a letter is none. */
export const optionalReasonSchema = z
  .union([
    z
      .string()
      .trim()
      .length(0)
      .transform(() => undefined),
    catalogReasonSchema,
  ])
  .optional();

const whatChanges = {
  ...catalogIdFields,
  kind: z.enum(CATALOG_PROPOSAL_KINDS),
  /** The recorded set that is wrong; only for a correction. */
  wrongConfigurationId: idSchema.nullable().default(null),
  label: catalogLabelSchema,
  /** The current period the person saw; null = none. */
  currentPeriodId: idSchema.nullable(),
};

export const namesWrongSet = (v: { kind?: string; wrongConfigurationId: number | null }) =>
  (v.kind === 'id_correction') === (v.wrongConfigurationId !== null);
export const WRONG_SET = {
  message: 'A correction names the wrong set, a new set does not',
  path: ['wrongConfigurationId'],
};

/** `POST /catalog/proposals`: sent from the Classes tab. An empty ID = not read. */
export const createCatalogProposalSchema = z
  .object({
    ...whatChanges,
    classId: idSchema,
    /** The run the IDs were read in, of a project where the person records results. */
    runId: idSchema,
    note: catalogReasonSchema,
  })
  .refine(hasAnyCatalogId, NO_CATALOG_ID)
  .refine(namesWrongSet, WRONG_SET);
export type CreateCatalogProposalInput = z.infer<typeof createCatalogProposalSchema>;

/** `POST /catalog/proposals/:id/withdraw`. */
export const withdrawCatalogProposalSchema = z.object({ note: optionalReasonSchema });
export type WithdrawCatalogProposalInput = z.infer<typeof withdrawCatalogProposalSchema>;

/** `POST /catalog/proposals/:id/reject`. */
export const rejectCatalogProposalSchema = z.object({ updatedAt, note: catalogReasonSchema });
export type RejectCatalogProposalInput = z.infer<typeof rejectCatalogProposalSchema>;

/** `POST /catalog/proposals/:id/approve`: what is saved, at first what the request asks for. */
export const approveCatalogProposalSchema = z
  .object({
    ...whatChanges,
    updatedAt,
    /** Start of a new set, needed for one; null = not known (only for the first set). */
    validFrom: catalogRecordStartSchema.optional(),
    /** Other classes with the wrong set that are corrected too. */
    classIds: z
      .array(idSchema)
      .max(MAX_CATALOG_CORRECTION_CLASSES)
      .refine((v) => new Set(v).size === v.length, { message: 'A class is chosen twice' })
      .default([]),
    note: optionalReasonSchema,
  })
  .refine(hasAnyCatalogId, NO_CATALOG_ID)
  .refine(namesWrongSet, WRONG_SET)
  .refine((v) => v.kind === 'id_correction' || v.validFrom !== undefined, {
    message: 'A new set needs its start',
    path: ['validFrom'],
  })
  .refine((v) => v.kind === 'id_correction' || v.classIds.length === 0, {
    message: 'A new set is that of one class',
    path: ['classIds'],
  });
export type ApproveCatalogProposalInput = z.infer<typeof approveCatalogProposalSchema>;

export const CATALOG_PROPOSAL_VIEWS = ['waiting', 'decided'] as const;

/** `GET /catalog/proposals`; every filter also works alone. */
export const listCatalogProposalsQuerySchema = paginationSchema.extend({
  /** `decided` = approved, rejected and withdrawn. Left out: all. */
  status: z.enum(CATALOG_PROPOSAL_VIEWS).optional(),
  /** Only those the person sent. */
  mine: queryBool.optional(),
  /** Part of a model or class code. */
  q: z.string().trim().max(CATALOG_LIMITS.maxSearch).optional(),
  kind: z.enum(CATALOG_PROPOSAL_KINDS).optional(),
});
export type ListCatalogProposalsQuery = z.infer<typeof listCatalogProposalsQuerySchema>;

/** `GET /catalog/proposals/:id`: `existingSet` for other IDs than those of the request; all four or none. */
export const catalogProposalQuerySchema = z
  .object(catalogIdFields)
  .partial()
  .refine(
    (v) => {
      const sent = CATALOG_ID_PLACES.filter((place) => v[place] !== undefined).length;
      return sent === 0 || sent === CATALOG_ID_PLACES.length;
    },
    { message: 'Send all four IDs or none' },
  );
export type CatalogProposalQuery = z.infer<typeof catalogProposalQuerySchema>;
