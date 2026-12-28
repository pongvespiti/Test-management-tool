import {
  catalogIdsOf,
  type CatalogClassDTO,
  type CatalogIds,
  type CatalogModelDetailDTO,
  type CatalogModelDTO,
  type CatalogProposalDetailDTO,
  type CatalogProposalDTO,
  type CatalogSetLabel,
  type RunUnitDTO,
  type RunUnitInput,
} from '@tmt/shared';
import {
  DEMO_PROPOSALS,
  DEMO_SECOND_RUN,
  DEMO_TESTED_RUNS,
  DEMO_UNITS,
  type DemoProposal,
} from './demo-proposals.js';
import type { Call } from './seed-client.js';

/** Each signed in as one demo account. */
interface Callers {
  lead: Call;
  tester: Call;
  /** The tester of the second project. */
  secondTester: Call;
}

interface RunPlace {
  projectId: number;
  runId: number;
}

interface Item {
  id: number;
  code: string;
}

/** A plan with one run in the second project; returns the id of the run. */
export async function seedSecondRun(lead: Call, projectId: number): Promise<number> {
  const { environment, planDocNo, ...run } = DEMO_SECOND_RUN;
  const path = `/projects/${projectId}`;
  const suite = await lead('POST', `${path}/suites`, { name: 'Sensor app', prefix: 'SN' });
  await lead('POST', `${path}/suites/${suite.id}/cases`, { title: 'Show the air quality' });
  const plan = await lead('POST', `${path}/plans`, {
    docNo: planDocNo,
    title: 'Sensor app test',
  });
  const { id } = await lead('POST', `${path}/plans/${plan.id}/runs`, {
    ...run,
    suiteId: suite.id,
    environment: Object.entries(environment).map(([label, value]) => ({ label, value })),
  });
  return id;
}

/** The runs of the first project that are named here, by code, each with its test date. */
async function seedTestDates(lead: Call, projectId: number): Promise<Map<string, number>> {
  const path = `/projects/${projectId}/runs`;
  const { items } = await lead<{ items: Item[] }>('GET', path);
  const named = items.filter((run) => DEMO_TESTED_RUNS[run.code] !== undefined);
  for (const run of named)
    await lead('PATCH', `${path}/${run.id}`, { testedDate: DEMO_TESTED_RUNS[run.code] });
  return new Map(named.map((run) => [run.code, run.id]));
}

/** The class with what is recorded for it now; null = another catalog than that of the demo. */
async function classNow(lead: Call, code: string): Promise<CatalogClassDTO | null> {
  const models = await lead<CatalogModelDTO[]>('GET', '/catalog/models');
  const model = models.find((m) => m.classes.some((c) => c.code === code));
  if (!model) return null;
  const { classes } = await lead<CatalogModelDetailDTO>('GET', `/catalog/models/${model.id}`);
  return classes.find((c) => c.code === code)!;
}

/** Saves the unit of a run that has none yet. */
const saveUnit = (sender: Call, { projectId, runId }: RunPlace, unit: RunUnitInput) =>
  sender<RunUnitDTO>('PUT', `/projects/${projectId}/runs/${runId}/configuration`, {
    unit,
    updatedAt: null,
  });

const unitOf = (classId: number, ids: CatalogIds, label: CatalogSetLabel): RunUnitInput => ({
  ...ids,
  classId,
  configurationId: null,
  label,
  wrongConfigurationId: null,
});

async function seedProposal(
  { lead, tester, secondTester }: Callers,
  { classCode, run, fromReading, end, ...ask }: DemoProposal,
  place: RunPlace,
): Promise<void> {
  const cls = await classNow(lead, classCode);
  if (!cls) return;
  const { currentSet } = cls;
  if (ask.kind === 'id_correction' && !currentSet) return;
  const sender = run === null ? secondTester : tester;
  const wrongConfigurationId = ask.kind === 'id_correction' ? currentSet!.id : null;
  const { id } = fromReading
    ? (
        await saveUnit(sender, place, {
          ...unitOf(cls.id, ask.ids, ask.label),
          kind: ask.kind,
          wrongConfigurationId,
          note: ask.note,
        })
      ).proposal!
    : await sender<CatalogProposalDTO>('POST', '/catalog/proposals', {
        kind: ask.kind,
        ...ask.ids,
        label: ask.label,
        note: ask.note,
        classId: cls.id,
        runId: place.runId,
        currentPeriodId: cls.periods.find((p) => p.validTo === null)?.id ?? null,
        wrongConfigurationId,
      });
  if (!end) return;
  const path = `/catalog/proposals/${id}`;
  if (end.how === 'withdraw') {
    await sender('POST', `${path}/withdraw`, { note: end.note });
    return;
  }
  const now = await lead<CatalogProposalDetailDTO>('GET', path);
  if (end.how === 'reject') {
    await lead('POST', `${path}/reject`, { updatedAt: now.updatedAt, note: end.note });
    return;
  }
  await lead('POST', `${path}/approve`, {
    updatedAt: now.updatedAt,
    currentPeriodId: now.currentPeriodId,
    kind: now.kind,
    wrongConfigurationId: now.kind === 'id_correction' ? now.wrongSet!.id : null,
    ...now.ids,
    label: now.label,
    validFrom: now.validFrom,
  });
}

/** A run with a known set, a copy of it, and a run whose IDs were corrected later. */
async function seedUnits(
  { lead, tester }: Callers,
  projectId: number,
  runIds: ReadonlyMap<string, number>,
): Promise<void> {
  const { known, copy, corrected } = DEMO_UNITS;
  const placeOf = (code: string): RunPlace => ({ projectId, runId: runIds.get(code)! });
  const cls = await classNow(lead, known.classCode);
  if (cls?.currentSet) {
    const unit = unitOf(cls.id, catalogIdsOf(cls.currentSet), known.label);
    await saveUnit(tester, placeOf(known.run), unit);
    const source = `/projects/${projectId}/runs/${runIds.get(copy.of)!}`;
    await tester('POST', `${source}/duplicate`, { code: copy.code });
  }
  const wrong = await classNow(lead, corrected.classCode);
  if (!wrong || wrong.currentSet) return;
  const { currentSet } = await lead<CatalogClassDTO>(
    'POST',
    `/catalog/classes/${wrong.id}/configurations`,
    {
      ...corrected.recorded,
      label: 'develop',
      validFrom: corrected.validFrom,
      currentPeriodId: null,
    },
  );
  const unit = unitOf(wrong.id, corrected.recorded, 'develop');
  await saveUnit(tester, placeOf(corrected.run), unit);
  await lead('POST', `/catalog/configurations/${currentSet!.id}/correct`, {
    ...corrected.right,
    classIds: [wrong.id],
    reason: corrected.reason,
  });
}

/**
 * Units of runs, and requests to change model data in every state; one of them from the second
 * project.
 */
export async function seedProposals(
  callers: Callers,
  projectId: number,
  second: RunPlace,
): Promise<void> {
  const runIds = await seedTestDates(callers.lead, projectId);
  for (const demo of DEMO_PROPOSALS) {
    const place = demo.run === null ? second : { projectId, runId: runIds.get(demo.run)! };
    await seedProposal(callers, demo, place);
  }
  await seedUnits(callers, projectId, runIds);
}
