/** A made-up catalog and workbook for the import tests, and what the API does with the writes. */
import {
  catalogCodeKey,
  catalogClassCode,
  catalogFunctionKey,
  catalogIdsKey,
  catalogImportDecisionsSchema,
  catalogPeriodWrites,
  compareCatalogImport,
  correctCatalogPeriods,
  recordCatalogPeriod,
  type CatalogControlPath,
  type CatalogIds,
  type CatalogImportComparison,
  type CatalogImportDecisionsInput,
  type CatalogImportSetWrite,
  type CatalogImportState,
  type CatalogImportStoredClass,
  type CatalogImportStoredModel,
  type CatalogPeriodPlan,
  type CatalogSetLabel,
  type CatalogSpecValue,
  type CatalogWorkbook,
  type CatalogWorkbookColumn,
  type CatalogWorkbookFields,
  type CatalogWorkbookModel,
} from '../src';

export const TODAY = '2026-12-23';
const LEAD = { id: 5, username: 'lead', displayName: 'Demo Lead' };

export const ids = (
  swIndoor = '',
  eepromIndoor = '',
  swOutdoor = '',
  eepromOutdoor = '',
): CatalogIds => ({ swIndoor, swOutdoor, eepromIndoor, eepromOutdoor });

// ------------------------------------------------------------------------------------ the catalog

/** Functions 1 Cool, 2 Dry (Mode) and 3 Eco (Special mode); sizes 18, 25, 35, 50. */
/** `lastFunctionIds`: `catalog_imports.function_ids` of the last import. */
type TestState = CatalogImportState & { lastFunctionIds: number[] };

export function makeState(...models: CatalogImportStoredModel[]): TestState {
  const fn = (id: number, groupName: string, groupOrder: number, name: string) => ({
    id,
    groupName,
    groupOrder,
    name,
    nameTh: null,
    sortOrder: id,
    retired: false,
  });
  return {
    latestDate: TODAY,
    lastFunctionIds: [],
    sizes: [18, 25, 35, 50].map((size) => ({ size, retired: false })),
    functions: [fn(1, 'Mode', 1, 'Cool'), fn(2, 'Mode', 1, 'Dry'), fn(3, 'Special mode', 2, 'Eco')],
    headers: [],
    sets: [],
    models,
  };
}

let nextId = 100;

export function storedModel(
  code: string,
  overrides: Partial<CatalogImportStoredModel> = {},
): CatalogImportStoredModel {
  nextId += 1;
  return {
    id: nextId,
    refNo: `FAM-${nextId}`,
    code,
    markets: ['TH'],
    marketStatus: 'current',
    gen: 'Gen 4',
    remark: null,
    fitment: 'unknown',
    remoteCode: null,
    manualUrl: null,
    retired: false,
    missing: false,
    workbookIds: { swIndoor: null, eepromIndoor: null },
    workbookFields: null,
    classes: [],
    specs: [],
    ...overrides,
  };
}

/** A class of `modelCode`; give it a set with `useSet`. */
export function storedClass(
  modelCode: string,
  size: number,
  overrides: Partial<CatalogImportStoredClass> = {},
): CatalogImportStoredClass {
  nextId += 1;
  return {
    id: nextId,
    size,
    code: catalogClassCode(modelCode, size),
    isReference: false,
    retired: false,
    periods: [],
    ...overrides,
  };
}

/** The class uses a set from `validFrom` on; the set is made when it is not there. */
export function useSet(
  state: CatalogImportState,
  cls: CatalogImportStoredClass,
  setIds: CatalogIds,
  label: CatalogSetLabel = 'final',
  validFrom: string | null = null,
): void {
  savePeriods(cls, periodsOf(cls, setIds), setIdOf(state, setIds, label));
  function periodsOf(c: CatalogImportStoredClass, wanted: CatalogIds): CatalogPeriodPlan {
    const id = findSet(state, wanted)?.id ?? null;
    return recordCatalogPeriod(c.periods, { configurationId: id, validFrom }, TODAY);
  }
}

const findSet = (state: CatalogImportState, wanted: CatalogIds) =>
  state.sets.find((s) => catalogIdsKey(s) === catalogIdsKey(wanted));

/** As the API: a record that was corrected away counts as new and takes the label that comes. */
function setIdOf(state: CatalogImportState, wanted: CatalogIds, label: CatalogSetLabel): number {
  const found = findSet(state, wanted);
  if (found?.correctedAway) Object.assign(found, { label, correctedAway: false });
  if (found && found.label !== label) throw new Error(`The set has the label ${found.label}`);
  if (found) return found.id;
  nextId += 1;
  state.sets.push({ id: nextId, ...wanted, label, correctedAway: false });
  return nextId;
}

function savePeriods(cls: CatalogImportStoredClass, plan: CatalogPeriodPlan, newSetId: number) {
  if (!plan.ok) throw new Error(`Periods of ${cls.code}: ${plan.problem}`);
  for (const w of catalogPeriodWrites(cls.periods, plan.periods)) {
    if (w.kind === 'remove') cls.periods = cls.periods.filter((p) => p.id !== w.id);
    else if (w.kind === 'end') cls.periods.find((p) => p.id === w.id)!.validTo = w.validTo;
    else {
      nextId += 1;
      cls.periods.push({
        id: nextId,
        configurationId: w.configurationId ?? newSetId,
        validFrom: w.validFrom,
        validTo: w.validTo,
        source: 'manual',
        recordedBy: LEAD,
        recordedAt: '2026-12-02T08:00:00.000Z',
      });
    }
  }
}

// ------------------------------------------------------------------------------------ the workbook

type Marks = Readonly<Record<string, readonly [CatalogSpecValue?, CatalogSpecValue?]>>;

export const [RW, RO, NO, BLANK] = ['read_write', 'read_only', 'not_supported', 'unknown'] as const;

/** `marks`: by function name, via app and via remote; undefined = not stated. */
export function fileModel(
  code: string,
  { marks = {}, ...rest }: Partial<Omit<CatalogWorkbookModel, 'cells'>> & { marks?: Marks } = {},
): CatalogWorkbookModel {
  const paths: CatalogControlPath[] = ['app', 'remote'];
  return {
    code,
    ids: {},
    fields: {},
    ...rest,
    cells: Object.entries(marks).flatMap(([name, values]) =>
      paths.flatMap((controlPath, i) => {
        const value = values[i];
        return value ? [{ headerKey: keyOf(name), controlPath, value }] : [];
      }),
    ),
  };
}

/** The groups of the function columns; every other name is in `Special mode`. */
const GROUPS: Readonly<Record<string, string>> = { Cool: 'Mode', Dry: 'Mode', Fan: 'Mode' };
const groupOf = (name: string) => GROUPS[name] ?? 'Special mode';
export const keyOf = (name: string) => catalogFunctionKey(groupOf(name), name);

/** A workbook with a column for every function its models name, and `extra` ones without marks. */
export function makeFile(models: CatalogWorkbookModel[], extra: string[] = []): CatalogWorkbook {
  const cells = models.flatMap((m) => m.cells);
  const names = [...new Set([...cells.map((c) => c.headerKey), ...extra.map(keyOf)])];
  const spelling = new Map(
    ['Cool', 'Dry', 'Fan', 'Eco', 'Turbo', 'Economy', 'GPS', ...extra].map((n) => [keyOf(n), n]),
  );
  return {
    sheet: 'Models',
    columns: names.map((headerKey): CatalogWorkbookColumn => {
      const name = spelling.get(headerKey)!;
      const marks = cells.filter((c) => c.headerKey === headerKey && c.value !== 'unknown');
      return { headerKey, groupName: groupOf(name), name, markCount: marks.length };
    }),
    models,
    warnings: [],
  };
}

/** All values of a file row that says nothing special. */
export const FIELDS: CatalogWorkbookFields = {
  markets: ['TH'],
  marketStatus: 'current',
  gen: 'Gen 4',
  fitment: 'unknown',
  remark: '',
  remoteCode: '',
  manualUrl: '',
};

// ------------------------------------------------------------------------------------ the import

export function compare(
  file: CatalogWorkbook,
  state: CatalogImportState,
  decisions: CatalogImportDecisionsInput = {},
): CatalogImportComparison {
  return compareCatalogImport(file, state, catalogImportDecisionsSchema.parse(decisions));
}

/** Confirms the import: the catalog as it is afterwards. `state` stays as it was. */
export function runImport(
  file: CatalogWorkbook,
  state: CatalogImportState,
  decisions: CatalogImportDecisionsInput = {},
): TestState {
  const { problems, writes } = compare(file, state, decisions);
  if (problems.length > 0) throw new Error(`Refused: ${JSON.stringify(problems)}`);
  const next = { ...structuredClone(state), lastFunctionIds: [] as number[] };
  for (const size of writes.sizes) next.sizes.push({ size, retired: false });
  const added = new Map<string, number>();
  for (const { headerKey, ...f } of writes.functions) {
    nextId += 1;
    added.set(headerKey, nextId);
    next.functions.push({ id: nextId, ...f, nameTh: null, retired: false });
  }
  for (const h of writes.headers) {
    next.headers = next.headers.filter((x) => x.headerKey !== h.headerKey);
    const functionId = h.target === 'function' ? h.functionId : (added.get(h.headerKey) ?? null);
    next.headers.push({
      headerKey: h.headerKey,
      functionId: h.target === 'ignored' ? null : functionId,
      ignoredEmpty: h.target === 'ignored' && h.empty,
    });
  }
  next.lastFunctionIds = writes.readColumns.map((c) => c.functionId ?? added.get(c.headerKey)!);
  for (const w of writes.models) {
    let model = next.models.find((m) => m.id === w.modelId);
    if (!model) {
      model = storedModel(w.code, w.create!);
      next.models.push(model);
    }
    Object.assign(model, w.update);
    if (w.update.code) {
      for (const c of model.classes) c.code = catalogClassCode(w.update.code, c.size);
    }
    Object.assign(model.workbookIds, w.workbookIds);
    if (w.workbookFields) model.workbookFields = w.workbookFields;
    if (w.found) model.missing = false;
    if (w.reference) {
      const { classId, size } = w.reference;
      for (const c of model.classes) c.isReference = c.id === classId;
      if (classId === null) {
        const cls = storedClass(model.code, size, { isReference: true });
        const taken = next.models.some((m) =>
          m.classes.some((c) => catalogCodeKey(c.code) === catalogCodeKey(cls.code)),
        );
        if (taken) throw new Error(`The code ${cls.code} is taken`);
        model.classes.push(cls);
      }
    }
    if (w.set) writeSet(next, model, w.set);
    for (const cell of w.cells) {
      const functionId = cell.functionId ?? added.get(cell.headerKey)!;
      const { controlPath, value, workbookValue, source } = cell;
      model.specs = model.specs.filter(
        (s) => s.functionId !== functionId || s.controlPath !== controlPath,
      );
      model.specs.push({ functionId, controlPath, value, workbookValue, source });
    }
  }
  const wrongSetIds = writes.models.flatMap(({ set }) =>
    set?.kind === 'correct' ? [set.wrongSetId] : [],
  );
  markCorrectedAway(next, wrongSetIds);
  for (const m of next.models) if (writes.missingModelIds.includes(m.id)) m.missing = true;
  return next;
}

function writeSet(
  state: CatalogImportState,
  model: CatalogImportStoredModel,
  w: CatalogImportSetWrite,
) {
  const cls = model.classes.find((c) => (w.classId === null ? c.isReference : c.id === w.classId))!;
  if (w.kind === 'record') return useSet(state, cls, w.ids, w.label, w.validFrom);
  const rightId = findSet(state, w.ids)?.id ?? null;
  const plan = correctCatalogPeriods(cls.periods, { wrongId: w.wrongSetId, rightId }, TODAY);
  savePeriods(cls, plan, setIdOf(state, w.ids, w.label));
}

/** As the API after all sets: a wrong set that no period has any more is marked. */
function markCorrectedAway(state: CatalogImportState, wrongSetIds: readonly number[]) {
  const periods = state.models.flatMap((m) => m.classes).flatMap((c) => c.periods);
  for (const set of state.sets) {
    const left = !periods.some((p) => p.configurationId === set.id);
    if (wrongSetIds.includes(set.id) && left) set.correctedAway = true;
  }
}

/** The IDs and label of the set a class uses now. */
export function currentSet(state: CatalogImportState, classCode: string) {
  const cls = state.models.flatMap((m) => m.classes).find((c) => c.code === classCode);
  const period = cls?.periods.find((p) => p.validTo === null);
  const set = state.sets.find((s) => s.id === period?.configurationId);
  if (!set) return null;
  const { correctedAway: _, ...values } = set;
  return { ...values, id: undefined, validFrom: period!.validFrom };
}

export const modelOf = (state: CatalogImportState, code: string) =>
  state.models.find((m) => m.code === code)!;

/** Value of a function in one path, `unknown` when nothing is stored. */
export function specOf(
  state: CatalogImportState,
  code: string,
  functionId: number,
  path: CatalogControlPath = 'app',
): CatalogSpecValue {
  const spec = modelOf(state, code).specs.find(
    (s) => s.functionId === functionId && s.controlPath === path,
  );
  return spec?.value ?? 'unknown';
}

/** What a person has to look at: nothing here = the same file changes and asks nothing. */
export function news(c: CatalogImportComparison) {
  return {
    changes: c.changes,
    questions: [...c.headers, ...c.missing, ...c.ids],
    problems: c.problems,
  };
}
export const NOTHING = { changes: [], questions: [], problems: [] };
