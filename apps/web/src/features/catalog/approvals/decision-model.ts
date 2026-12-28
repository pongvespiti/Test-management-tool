import {
  approveCatalogProposalSchema,
  CATALOG_ID_PLACES,
  changedIds,
  proposalEffect,
  proposalIds,
  proposalReadOn,
  proposedStart,
  rejectCatalogProposalSchema,
  type ApproveCatalogProposalInput,
  type CatalogIds,
  type CatalogProposalDetailDTO,
  type CatalogProposalKind,
  type CatalogSetDTO,
  type ProposalEffect,
  type RejectCatalogProposalInput,
} from '@tmt/shared';
import { toDateOnly } from '@/components/common/date-input';
import { schemaErrors, type FlatErrors } from '@/lib/form-errors';
import { translateNow } from '@/lib/i18n';
import {
  idsKey,
  START_MISSING,
  START_MISSING_OR_UNKNOWN,
  todayHere,
  typedIds,
  type SetFormValues,
} from '../set-form-model';

/** What an approver decides on one request: the fields are those of the set dialogs. */

/** A class without a set has nothing to correct: it can only get a new one. */
export const kindOf = ({ kind, wrongSet }: CatalogProposalDetailDTO): CatalogProposalKind =>
  wrongSet ? kind : 'new_configuration';

/** The start of a new set: that of the request, or for a correction the day of the test. */
const startOf = ({ validFrom, evidence, createdAt }: CatalogProposalDetailDTO): string =>
  validFrom ??
  proposedStart(evidence.testedOn, {
    sentOn: toDateOnly(new Date(createdAt))!,
    today: todayHere(),
  });

const idsAs = (seen: CatalogProposalDetailDTO, kind: CatalogProposalKind): CatalogIds =>
  proposalIds(seen, kind, seen.wrongSet);

/** What the request asks for when it is decided as `kind`. */
export const decisionValues = (
  seen: CatalogProposalDetailDTO,
  kind: CatalogProposalKind,
): SetFormValues => ({
  ...idsAs(seen, kind),
  label: seen.label,
  start: startOf(seen),
  startUnknown: false,
  reason: '',
  otherClassIds: [],
  base: null,
});

/** What the approver did not touch follows the request; what was typed stays. */
export function valuesFor(
  values: SetFormValues,
  from: { seen: CatalogProposalDetailDTO; kind: CatalogProposalKind },
  to: { seen: CatalogProposalDetailDTO; kind: CatalogProposalKind },
): SetFormValues {
  const typed = typedIds(values);
  const [old, next] = [decisionValues(from.seen, from.kind), decisionValues(to.seen, to.kind)];
  const ids = { ...typed };
  for (const place of CATALOG_ID_PLACES) if (typed[place] === old[place]) ids[place] = next[place];
  const others = to.seen.wrongSet?.id === from.seen.wrongSet?.id ? to.seen.otherClasses : [];
  return {
    ...values,
    ...ids,
    start: values.start === old.start ? next.start : values.start,
    startUnknown: values.startUnknown && to.seen.periods.length === 0,
    otherClassIds: values.otherClassIds.filter((id) => others.some((c) => c.id === id)),
  };
}

/** True when leaving would lose something. */
export function isDecisionTyped(
  seen: CatalogProposalDetailDTO,
  kind: CatalogProposalKind,
  values: SetFormValues,
): boolean {
  const first = decisionValues(seen, kind);
  return (
    kind !== kindOf(seen) ||
    values.reason.trim() !== '' ||
    idsKey(values) !== idsKey(first) ||
    values.label !== first.label ||
    values.start !== first.start ||
    values.startUnknown ||
    values.otherClassIds.length > 0
  );
}

const startAsked = ({ start, startUnknown }: SetFormValues) => (startUnknown ? null : start);

export function decisionEffect(
  seen: CatalogProposalDetailDTO,
  kind: CatalogProposalKind,
  values: SetFormValues,
  existingSet: CatalogSetDTO | null,
): ProposalEffect {
  return proposalEffect(seen, {
    kind,
    ids: typedIds(values),
    wrongSetId: kind === 'id_correction' ? (seen.wrongSet?.id ?? null) : null,
    label: values.label || seen.label,
    validFrom: startAsked(values),
    existingSet,
    otherClasses: seen.otherClasses,
    classIds: values.otherClassIds,
    wrongSetRuns: seen.wrongSetRuns,
    testedOn: proposalReadOn(seen),
  });
}

/**
 * The first day a new set can start: that of the current one, or any day when the unit was read
 * before it, as the set is then saved as an earlier one. Undefined = the class has no dated set.
 */
export function earliestStartOf(seen: CatalogProposalDetailDTO): string | undefined {
  const current = seen.periods.find((p) => p.validTo === null)?.validFrom ?? undefined;
  const readOn = proposalReadOn(seen);
  return current && readOn && readOn < current ? undefined : current;
}

/** The IDs that differ between two sets, on each side; a missing one is left out. */
export function idsThatDiffer(before: CatalogIds, after: CatalogIds) {
  const places = changedIds(before, after);
  const textOf = (ids: CatalogIds) =>
    places
      .map((place) => ids[place])
      .filter((id) => id !== '')
      .join(', ');
  return { before: textOf(before), after: textOf(after) };
}

/** A correction of a request without a note needs the reason of the approver. */
export const needsReason = (seen: CatalogProposalDetailDTO, kind: CatalogProposalKind): boolean =>
  kind === 'id_correction' && seen.note === null;

const rawApproval = (
  seen: CatalogProposalDetailDTO,
  kind: CatalogProposalKind,
  values: SetFormValues,
) => {
  const isCorrection = kind === 'id_correction';
  return {
    ...typedIds(values),
    kind,
    wrongConfigurationId: isCorrection ? (seen.wrongSet?.id ?? null) : null,
    label: values.label || undefined,
    currentPeriodId: seen.currentPeriodId,
    updatedAt: seen.updatedAt,
    validFrom: isCorrection ? undefined : startAsked(values),
    classIds: isCorrection ? values.otherClassIds : [],
    note: values.reason,
  };
};

export const reasonMissing = () => translateNow('Type a reason');

const fieldOf = (path: string) =>
  path === 'validFrom' ? 'start' : path === 'note' ? 'reason' : path;

export function approvalErrors(
  seen: CatalogProposalDetailDTO,
  kind: CatalogProposalKind,
  values: SetFormValues,
): FlatErrors {
  const errors = schemaErrors(
    approveCatalogProposalSchema,
    rawApproval(seen, kind, values),
    fieldOf,
  );
  if (kind === 'new_configuration' && startAsked(values) === null) {
    if (seen.periods.length > 0) errors.start = START_MISSING;
    else if (!values.startUnknown) errors.start = START_MISSING_OR_UNKNOWN;
  }
  if (needsReason(seen, kind) && values.reason.trim() === '') errors.reason = reasonMissing();
  return errors;
}

export const approvalBody = (
  seen: CatalogProposalDetailDTO,
  kind: CatalogProposalKind,
  values: SetFormValues,
): ApproveCatalogProposalInput =>
  approveCatalogProposalSchema.parse(rawApproval(seen, kind, values));

const rawRejection = (seen: CatalogProposalDetailDTO, { reason }: SetFormValues) => ({
  updatedAt: seen.updatedAt,
  note: reason,
});

export function rejectionErrors(seen: CatalogProposalDetailDTO, values: SetFormValues): FlatErrors {
  if (values.reason.trim() === '') return { reason: reasonMissing() };
  return schemaErrors(rejectCatalogProposalSchema, rawRejection(seen, values), fieldOf);
}

export const rejectionBody = (
  seen: CatalogProposalDetailDTO,
  values: SetFormValues,
): RejectCatalogProposalInput => rejectCatalogProposalSchema.parse(rawRejection(seen, values));
