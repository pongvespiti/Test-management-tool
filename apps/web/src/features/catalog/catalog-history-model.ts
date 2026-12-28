import {
  appSupportHistoryWords,
  CATALOG_ID_PLACES,
  type AppSupportWords,
  type CatalogHistoryEntryDTO,
  type CatalogHistoryGroup,
  type CatalogHistoryValues,
  type CatalogSetLabel,
} from '@tmt/shared';
import { CONTROL_PATH_TEXTS, SPEC_VALUE_TEXTS } from './spec-texts';
import {
  CATALOG_FITMENT_LABELS,
  CATALOG_MARKET_STATUS_LABELS,
  CATALOG_SET_LABELS,
} from '@/lib/labels';
import { formatDate } from '@/lib/format';
import type { TFunction } from '@/lib/i18n';
import { appSupportWordText } from './app-support/app-support-texts';
import { versionSentence } from './app-support/app-version-history';
import { reviewSubject } from './change-points/review-history';
import { serverFeatureSentence } from './server/server-history-texts';
import { PLACE_NAMES, startText } from './set-text';

/** Values of a change in a fixed order; the server may send its JSON keys in any order. */
const VALUE_ORDER = [
  'code',
  'size',
  'name',
  'nameTh',
  'groupName',
  'sortOrder',
  'markets',
  'marketStatus',
  'gen',
  'fitment',
  'remoteCode',
  'manualUrl',
  'remark',
  'isReference',
  'retired',
] as const satisfies readonly (keyof CatalogHistoryValues)[];

type ValueKey = (typeof VALUE_ORDER)[number];

const FIELD_NAMES = {
  code: 'Model code',
  size: 'Class (size)',
  name: 'English name',
  nameTh: 'Thai name',
  groupName: 'Group',
  sortOrder: 'Order',
  markets: 'Markets',
  marketStatus: 'Market status',
  gen: 'Gen',
  fitment: 'Built in or option',
  remoteCode: 'Remote control code',
  manualUrl: 'Manual link',
  remark: 'Note',
  isReference: 'Reference class',
  retired: 'In use or retired',
} as const satisfies Record<ValueKey, string>;

/** English names of functions by id. */
export type FunctionNames = ReadonlyMap<number, string>;

/**
 * Names for the rows that only hold what changed: of the functions there are now, and of those
 * the history itself names.
 */
export function functionNames(
  entries: readonly CatalogHistoryEntryDTO[],
  functions: readonly { id: number; name: string }[] = [],
): FunctionNames {
  const names = new Map<number, string>();
  for (const { entityType, entityId, before, after } of entries) {
    const name = after?.name ?? before?.name;
    if (entityType === 'function' && name) names.set(entityId, name);
  }
  for (const { id, name } of functions) names.set(id, name);
  return names;
}

/** What the change is about: "Class 60", the model itself, "Spec", a function, app support … */
export function historySubject(
  entry: CatalogHistoryEntryDTO,
  t: TFunction,
  names?: FunctionNames,
): string {
  if (entry.entityType === 'model') return entry.modelCode ?? t('Model');
  if (entry.entityType === 'spec') return t('Spec');
  if (entry.entityType === 'function')
    return entry.after?.name ?? entry.before?.name ?? names?.get(entry.entityId) ?? t('Function');
  if (entry.entityType === 'configuration') return reviewSubject([entry], t);
  if (entry.entityType === 'app_support') return t('App support|history');
  if (entry.entityType === 'app_version')
    return t('Version {version}', {
      version: entry.after?.versionName ?? entry.before?.versionName,
    });
  if (entry.entityType === 'server_value') return t('Server features');
  if (entry.entityType === 'server_feature')
    return entry.after?.featureName ?? entry.before?.featureName ?? t('Feature|server');
  return entry.size === null ? t('Class') : t('Class {size}', { size: entry.size });
}

/**
 * What was done: "Added", or the name of the changed value. `words` of the whole history of the
 * model tell a first plan from a later one.
 */
export function historyAction(
  entry: CatalogHistoryEntryDTO,
  t: TFunction,
  words?: ReadonlyMap<number, AppSupportWords>,
): string {
  if (entry.entityType === 'app_support') {
    const said = words?.get(entry.id) ?? appSupportHistoryWords([entry]).get(entry.id);
    return said ? appSupportWordText(said, entry.after?.appVersion?.name ?? '', t) : t('Changed');
  }
  switch (entry.action) {
    case 'created':
      return t('Added|history');
    case 'retired':
      return t('Retired');
    case 'restored':
      return t('Restored');
    case 'merged':
      return t('Merged');
    case 'deleted':
      return t('Deleted|history');
    case 'confirmed':
      return t('Support confirmed');
    case 'recorded':
      // A row about the set itself: what a corrected-away record lost when it was used again.
      if (entry.entityType === 'configuration') return recordedAgain(entry, t);
      return entry.after?.validTo
        ? t('Earlier SW/EEPROM set recorded')
        : t('SW/EEPROM set recorded');
    case 'corrected':
      if (entry.entityType === 'configuration') return correctedBack(entry, t);
      return changedPlaces(entry).length > 0 || entry.before?.validFrom === entry.after?.validFrom
        ? t('ID corrected')
        : t('Start date corrected');
    case 'finalised':
      return t('Changed to Final, same IDs');
    case 'points_changed':
      return t('Change points edited');
    case 'reopened':
      return entry.before?.points?.length
        ? t('Changed back to Develop, change points withdrawn')
        : t('Changed back to Develop');
    case 'proposed':
      return entry.proposal?.kind === 'id_correction'
        ? t('Correction proposed')
        : t('SW/EEPROM set proposed');
    case 'approved':
      return t('Request approved');
    case 'rejected':
      return t('Request rejected');
    case 'withdrawn':
      return t('Request withdrawn');
    case 'updated': {
      // An import and "Edit details" can change several values at once.
      const keys = VALUE_ORDER.filter(
        (k) => entry.after?.[k] !== undefined || entry.before?.[k] !== undefined,
      );
      return keys.map((key) => fieldName(entry, key, t)).join(', ') || t('Changed');
    }
  }
}

function recordedAgain({ before }: CatalogHistoryEntryDTO, t: TFunction): string {
  if (!before?.points) return t('Set recorded again as new, old label dropped');
  return before.points.length > 0
    ? t('Set recorded again as new, old change points withdrawn')
    : t('Set recorded again as new, old review dropped');
}

/** What a corrected-away set had of its own when a correction gave it to a class again. */
function correctedBack({ before }: CatalogHistoryEntryDTO, t: TFunction): string {
  const label = CATALOG_SET_LABELS[before?.label ?? 'develop'];
  if (!before?.points) return t('Set used again, old {label} label dropped', { label });
  return before.points.length > 0
    ? t('Set used again, old {label} label and change points dropped', { label })
    : t('Set used again, old {label} label and review dropped', { label });
}

const fieldName = (entry: CatalogHistoryEntryDTO, key: ValueKey, t: TFunction): string =>
  key === 'code' && entry.entityType === 'class' ? t('Class code') : t(FIELD_NAMES[key]);

function valueText(
  entry: CatalogHistoryEntryDTO,
  values: CatalogHistoryValues,
  key: ValueKey,
  t: TFunction,
): string | null {
  if (key === 'marketStatus') {
    if (values.marketStatus) return CATALOG_MARKET_STATUS_LABELS[values.marketStatus];
    return values.marketStatus === null ? t('Same as the model') : null;
  }
  if (key === 'retired') {
    if (values.retired === undefined) return null;
    return values.retired ? t('Retired') : t('In use|catalog');
  }
  if (key === 'fitment') return values.fitment ? CATALOG_FITMENT_LABELS[values.fitment] : null;
  if (key === 'isReference') {
    // A new class is not one; only the change of it is told.
    if (values.isReference === undefined || entry.action === 'created') return null;
    return values.isReference ? t('Reference class') : t('Not the reference class');
  }
  if (key === 'markets') return values.markets?.join(', ') || null;
  // The size of a class is already in the subject of the row.
  if (key === 'size' && entry.entityType === 'class') return null;
  const value = values[key];
  return value === undefined || value === null || value === '' ? null : String(value);
}

/** The old or new values as text, `null` when there is nothing to show. */
export function historyValues(
  entry: CatalogHistoryEntryDTO,
  side: 'before' | 'after',
  t: TFunction,
): string | null {
  const values = entry[side];
  if (!values) return null;
  const texts = VALUE_ORDER.map((key) => valueText(entry, values, key, t)).filter(
    (v): v is string => v !== null,
  );
  return texts.length > 0 ? texts.join(' · ') : null;
}

/** True for a row that holds a whole set (`catalogSetValues`): recorded, corrected or proposed. */
export const isSetEntry = ({ action, entityType }: CatalogHistoryEntryDTO): boolean =>
  action === 'recorded' || action === 'corrected' || entityType === 'proposal';

/** It holds every value of the set, not only those that changed. */
const isWholeSet = ({ action, entityType, proposal }: CatalogHistoryEntryDTO): boolean =>
  action === 'recorded' || (entityType === 'proposal' && proposal?.kind === 'new_configuration');

/** Who did it; the sender of a request can be hidden. */
export const historyPerson = (
  { user, action, proposal }: CatalogHistoryEntryDTO,
  t: TFunction,
): string =>
  proposal?.senderHidden && (action === 'proposed' || action === 'withdrawn')
    ? t('A person of another project')
    : (user?.displayName ?? t('Unknown'));

/** The note of a request or the reason of its answer; null = there is none. */
export function proposalReason(
  { action, proposal }: CatalogHistoryEntryDTO,
  t: TFunction,
): string | null {
  if (!proposal) return null;
  const { note, decisionNote, senderHidden } = proposal;
  const isAnswer = action === 'rejected' || action === 'withdrawn';
  const text = action === 'proposed' ? note : isAnswer ? decisionNote : (decisionNote ?? note);
  // What was written goes with the project of the sender, also the reason of a decision.
  return text ?? (senderHidden ? t('The note is not shown: it is of another project.') : null);
}

const changedPlaces = ({ before, after }: CatalogHistoryEntryDTO) =>
  CATALOG_ID_PLACES.filter((place) => (before?.[place] ?? '') !== (after?.[place] ?? ''));

export interface SetHistoryValues {
  /** Name of the ID (indoor or outdoor) and the ID; '' = not recorded. */
  ids: { name: string; id: string }[];
  label: CatalogSetLabel | null;
  /** "Dec 8, 2026" or "Start not known"; null when it is not part of the change. */
  start: string | null;
}

/** One side of a set row: the whole set when it was recorded, only what changed in a correction. */
export function setHistoryValues(
  entry: CatalogHistoryEntryDTO,
  side: 'before' | 'after',
  t: TFunction,
): SetHistoryValues | null {
  const values = entry[side];
  if (!values) return null;
  const whole = isWholeSet(entry);
  const { before, after } = entry;
  const places = whole ? CATALOG_ID_PLACES : changedPlaces(entry);
  return {
    ids: places.map((place) => ({ name: t(PLACE_NAMES[place]), id: values[place] ?? '' })),
    label: whole || before?.label !== after?.label ? (values.label ?? null) : null,
    start:
      // A proposed correction has no start: it asks for other IDs only.
      (whole || (entry.entityType !== 'proposal' && before?.validFrom !== after?.validFrom)) &&
      values.validFrom !== undefined
        ? periodText(values.validFrom, values.validTo, t)
        : null,
  };
}

/** The start of a set, with its end when it was recorded as an earlier one. */
const periodText = (from: string | null, to: string | undefined, t: TFunction): string =>
  to
    ? t('{from} to {to}|set', { from: startText(from, t), to: formatDate(to) })
    : startText(from, t);

/** "Excel file spec-check.xlsx" of a row an import wrote; null = typed. */
export const importSource = (
  { source, import: file }: Pick<CatalogHistoryEntryDTO, 'source' | 'import'>,
  t: TFunction,
): string | null => {
  if (file) return t('Excel file {file}', { file: file.fileName });
  return source === 'workbook' ? t('Import from Excel') : null;
};

/** Reason of a saved operation: the one of all its rows, or where to find the different ones. */
export function groupReason(group: CatalogHistoryGroup, t: TFunction): string | null {
  if (group.reason !== null) return group.reason;
  return group.entries.some((e) => e.reason !== null) ? t('Reason in each change') : null;
}

/** One changed spec cell each: "Eco via app: Read/Write to Read only". */
export function specHistoryLines(entry: CatalogHistoryEntryDTO, t: TFunction): string[] {
  const before = entry.before?.cells ?? [];
  return (entry.after?.cells ?? []).map((cell, i) =>
    t('{cell}: {before} to {after}', {
      cell: t(CONTROL_PATH_TEXTS[cell.controlPath].cell, { name: cell.name }),
      before: t(SPEC_VALUE_TEXTS[before[i]?.value ?? 'unknown'].label),
      after: t(SPEC_VALUE_TEXTS[cell.value].label),
    }),
  );
}

/** A function was renamed, moved or merged; `null` for every other change. */
function functionSentence(
  entry: CatalogHistoryEntryDTO,
  name: string,
  t: TFunction,
): string | null {
  if (entry.entityType !== 'function') return null;
  const { action, before, after } = entry;
  if (action === 'merged')
    return t('“{from}” merged into “{to}”', { from: before?.name ?? '', to: name });
  if (action !== 'updated') return null;
  if (after?.name !== undefined)
    return t('{old} renamed to {name}', { old: before?.name ?? '', name });
  if (after?.nameTh !== undefined) return t('Thai name of {name} changed', { name });
  if (after?.sortOrder !== undefined) return t('{name} moved', { name });
  return null;
}

/** One line for the history of a list: "Class 71 added". */
export function historySentence(
  entry: CatalogHistoryEntryDTO,
  t: TFunction,
  names?: FunctionNames,
): string {
  const name = historySubject(entry, t, names);
  const own =
    functionSentence(entry, name, t) ??
    serverFeatureSentence(entry, name, t) ??
    versionSentence(entry, t);
  if (own) return own;
  // Thai says what an English function name is: "เพิ่มฟังก์ชัน Eco".
  const what =
    entry.entityType === 'function'
      ? t('{name}|function', { name })
      : entry.entityType === 'server_feature'
        ? t('{name}|feature', { name })
        : name;
  switch (entry.action) {
    case 'created':
      return t('{name} added', { name: what });
    case 'retired':
      return t('{name} retired', { name: what });
    case 'restored':
      return t('{name} restored', { name: what });
    case 'merged':
      return t('{name} merged', { name: what });
    case 'deleted':
      return t('{name} deleted', { name: what });
    case 'recorded':
    case 'corrected':
    case 'updated':
    case 'finalised':
    case 'points_changed':
    case 'reopened':
    case 'confirmed':
    case 'proposed':
    case 'approved':
    case 'rejected':
    case 'withdrawn':
      return t('{name} changed', { name: what });
  }
}

/**
 * What a saved operation did: the action of its first row, or "Changed" for any edit. When a set
 * lost its old label or points on the way it says so too, because the rows of it can be folded.
 */
export const operationAction = (
  entries: readonly CatalogHistoryEntryDTO[],
  t: TFunction,
): string => {
  const first = entries[0]!;
  if (first.entityType === 'server_value') return '';
  const done = first.action === 'updated' ? t('Changed') : historyAction(first, t);
  const lost = entries.find((e) => e !== first && e.entityType === 'configuration');
  return lost ? `${done}. ${historyAction(lost, t)}` : done;
};

/** The things one saved operation touched, each once, for its closed row. */
export const operationSubjects = (
  entries: readonly CatalogHistoryEntryDTO[],
  t: TFunction,
): string =>
  [
    ...new Set(
      entries.map((e) =>
        e.entityType === 'server_value'
          ? ((e.after ?? e.before)?.featureName ?? '')
          : historySubject(e, t),
      ),
    ),
  ].join(', ');
