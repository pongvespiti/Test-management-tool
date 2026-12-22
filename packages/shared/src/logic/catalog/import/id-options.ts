/** What the IDs of the file mean for each class of a model: the choices a person gets. */
import type { CatalogIds } from '../../../dto';
import type {
  CatalogImportClassDTO,
  CatalogImportIdsDTO,
  CatalogImportNewSetDTO,
  CatalogImportWarningDTO,
} from '../../../dto-catalog-import';
import type { CatalogMarketStatus, CatalogSetLabel } from '../../../enums';
import type { CatalogImportIdAction } from '../../../schemas/catalog-import';
import { catalogClassCode } from '../codes';
import { catalogIdsKey } from '../ids';
import { catalogStartRange } from '../periods';
import { catalogModelRef, type CatalogImportPair } from './models';
import type { CatalogSetIndex } from './set-index';
import type { CatalogImportStoredClass, CatalogImportStoredModel } from './types';
import { CATALOG_WORKBOOK_ID_PLACES, type CatalogWorkbookIdPlace } from './workbook';

type LastIds = CatalogImportStoredModel['workbookIds'];
type FileIds = CatalogImportPair['file']['ids'];

const NO_IDS: CatalogIds = { swIndoor: '', swOutdoor: '', eepromIndoor: '', eepromOutdoor: '' };
/** Another class than the reference class was never compared with a file. */
const NEVER: LastIds = { swIndoor: null, eepromIndoor: null };

/** What the file says for one class; `cls` null = a class that does not exist yet. */
export interface CatalogClassIdEffect {
  current: CatalogImportStoredClass['periods'][number] | null;
  /** The IDs the class uses now. */
  now: CatalogIds;
  actions: CatalogImportIdAction[];
  changed: CatalogWorkbookIdPlace[];
  /** Known IDs that stay because the file has none. */
  blank: CatalogWorkbookIdPlace[];
  newIds: CatalogIds;
  correctIds: CatalogIds;
}

/**
 * Each ID on its own: what the last file said already, and a blank, keep what TMT has, also when
 * that is no ID. So the IDs of a new set can be one of the file and one of TMT. A class without a
 * set has nothing to keep: with anything new it gets all IDs of the file, also one left out before.
 * IDs that came from the last file cannot be kept: TMT never said them.
 */
export function catalogClassIdEffect(
  cls: Pick<CatalogImportStoredClass, 'periods'> | null,
  fileIds: FileIds,
  last: LastIds,
  sets: CatalogSetIndex,
): CatalogClassIdEffect {
  const current = cls?.periods.find((p) => p.validTo === null) ?? null;
  const now = current ? sets.get(current.configurationId) : NO_IDS;
  const said = CATALOG_WORKBOOK_ID_PLACES.filter(
    (p) => fileIds[p] !== undefined && fileIds[p] !== last[p],
  );
  const differs = (p: CatalogWorkbookIdPlace) => !!fileIds[p] && fileIds[p] !== now[p];
  const news = said.filter(differs);
  const changed = current || news.length === 0 ? news : CATALOG_WORKBOOK_ID_PLACES.filter(differs);
  const blank = said.filter((p) => fileIds[p] === '' && now[p] !== '');
  const indoor = Object.fromEntries(
    CATALOG_WORKBOOK_ID_PLACES.map((p) => [p, changed.includes(p) ? fileIds[p]! : now[p]]),
  ) as Record<CatalogWorkbookIdPlace, string>;
  return {
    current,
    now,
    actions: idActions(),
    changed,
    blank,
    newIds: { ...NO_IDS, ...indoor },
    correctIds: { swOutdoor: now.swOutdoor, eepromOutdoor: now.eepromOutdoor, ...indoor },
  };

  function idActions(): CatalogImportIdAction[] {
    if (changed.length === 0) return ['keep'];
    if (!cls || cls.periods.length === 0) return ['fill'];
    if (!current) return ['keep', 'new_set'];
    const fromLastFile = news.every((p) => now[p] !== '' && now[p] === last[p]);
    return fromLastFile ? ['new_set', 'correct'] : ['keep', 'new_set', 'correct'];
  }
}

/** A model whose IDs of the file have to go somewhere. */
export interface CatalogIdCase {
  pair: CatalogImportPair;
  marketStatus: CatalogMarketStatus;
  /** Null = none yet. */
  reference: CatalogImportStoredClass | null;
  required: boolean;
  /** Classes in use of the model, by size. */
  classes: { cls: CatalogImportStoredClass; effect: CatalogClassIdEffect }[];
  /** For a class that does not exist yet. */
  newClass: CatalogClassIdEffect;
}

export type CatalogIdFinding =
  /** The file says nothing new about IDs. */
  | { kind: 'same' }
  /** Nothing to decide; what the file says is only remembered. */
  | { kind: 'remember'; warnings: CatalogImportWarningDTO[] }
  | { kind: 'skipped'; warnings: CatalogImportWarningDTO[] }
  | ({ kind: 'case' } & CatalogIdCase);

export function findCatalogIds(
  pair: CatalogImportPair,
  marketStatus: CatalogMarketStatus,
  sets: CatalogSetIndex,
): CatalogIdFinding {
  const { file, stored } = pair;
  const last = stored?.workbookIds ?? NEVER;
  const said = CATALOG_WORKBOOK_ID_PLACES.filter(
    (p) => file.ids[p] !== undefined && file.ids[p] !== last[p],
  );
  if (said.length === 0) return { kind: 'same' };

  const reference = stored?.classes.find((c) => c.isReference) ?? null;
  if (reference?.retired) {
    const classCode = classCodeOf(pair, reference);
    const warning = { kind: 'reference_retired', classCode } as const;
    return {
      kind: 'skipped',
      warnings: [{ ...warning, modelId: stored!.id, code: file.code }],
    };
  }
  if (!reference && said.every((p) => file.ids[p] === ''))
    return { kind: 'remember', warnings: [] };

  const classes = (stored?.classes ?? [])
    .filter((c) => !c.retired)
    .toSorted((a, b) => a.size - b.size)
    .map((cls) => {
      const lastIds = cls === reference ? last : NEVER;
      return { cls, effect: catalogClassIdEffect(cls, file.ids, lastIds, sets) };
    });
  const effect = classes.find(({ cls }) => cls === reference)?.effect;
  if (effect && effect.changed.length === 0) {
    return { kind: 'remember', warnings: blankIdWarnings(pair, reference!, effect) };
  }
  return {
    kind: 'case',
    pair,
    marketStatus,
    reference,
    required: !effect?.actions.includes('fill'),
    classes,
    newClass: catalogClassIdEffect(null, file.ids, NEVER, sets),
  };
}

/** The code of a class after the import, also when its model gets a new one. */
export const classCodeOf = (
  { code }: CatalogImportPair,
  { size }: Pick<CatalogImportStoredClass, 'size'>,
): string => catalogClassCode(code, size);

export function blankIdWarnings(
  pair: CatalogImportPair,
  cls: Pick<CatalogImportStoredClass, 'size'>,
  { blank, now }: CatalogClassIdEffect,
): CatalogImportWarningDTO[] {
  return blank.map((place) => ({
    kind: 'id_blank',
    modelId: pair.stored?.id ?? null,
    code: pair.file.code,
    classCode: classCodeOf(pair, cls),
    place,
    value: now[place],
  }));
}

/** The label a set of these IDs has, or should get. */
export type CatalogLabelOf = (ids: CatalogIds) => { label: CatalogSetLabel; labelFixed: boolean };

/**
 * A set that is there has its label. A new one is Final as soon as one of the models that could
 * make it is not New, otherwise Develop.
 */
export function catalogLabels(
  cases: readonly CatalogIdCase[],
  sets: CatalogSetIndex,
): CatalogLabelOf {
  const final = new Set(
    cases
      .filter((c) => c.marketStatus !== 'new')
      .flatMap((c) => [c.newClass, ...c.classes.map(({ effect }) => effect)])
      .map((effect) => catalogIdsKey(effect.newIds)),
  );
  return (ids) => {
    const existing = sets.find(ids);
    if (existing) return { label: existing.label, labelFixed: true };
    return { label: final.has(catalogIdsKey(ids)) ? 'final' : 'develop', labelFixed: false };
  };
}

export function toCatalogIdsDTO(
  { pair, reference, required, classes, newClass }: CatalogIdCase,
  labelOf: CatalogLabelOf,
  sets: CatalogSetIndex,
  latestDate: string,
): CatalogImportIdsDTO {
  const newSet = ({ newIds }: CatalogClassIdEffect): CatalogImportNewSetDTO => ({
    ids: newIds,
    ...labelOf(newIds),
  });
  const { code, modelId, refNo } = catalogModelRef(pair);
  return {
    code,
    modelId,
    refNo,
    required,
    referenceSize: reference?.size ?? null,
    classes: classes.map(({ cls, effect }): CatalogImportClassDTO => {
      const { current, actions, changed, correctIds } = effect;
      const wrong = current && sets.get(current.configurationId);
      return {
        classId: cls.id,
        size: cls.size,
        code: classCodeOf(pair, cls),
        current: current && {
          set: wrong!,
          validFrom: current.validFrom,
          source: current.source,
          recordedBy: current.recordedBy,
          recordedAt: current.recordedAt,
        },
        actions,
        changed,
        newSet: changed.length > 0 ? newSet(effect) : null,
        start: actions.includes('new_set') ? catalogStartRange(cls.periods, latestDate) : null,
        correction:
          wrong && actions.includes('correct')
            ? {
                ids: correctIds,
                label: sets.find(correctIds)?.label ?? wrong.label,
                otherClassCodes: sets.otherUsers(wrong.id, cls.code),
              }
            : null,
      };
    }),
    newClass: newSet(newClass),
  };
}
