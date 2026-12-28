import type {
  CatalogModelDetailDTO,
  CatalogModelDTO,
  CatalogProposalDetailDTO,
  CatalogProposalDTO,
} from '@tmt/shared';
import {
  DEMO_PROPOSALS,
  DEMO_SECOND_RUN,
  DEMO_TESTED_RUNS,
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

/** The runs of the first project that the requests name, by code, each with its test date. */
async function seedTestDates(lead: Call, projectId: number): Promise<Map<string, number>> {
  const path = `/projects/${projectId}/runs`;
  const { items } = await lead<{ items: Item[] }>('GET', path);
  const named = items.filter((run) => DEMO_TESTED_RUNS[run.code] !== undefined);
  for (const run of named)
    await lead('PATCH', `${path}/${run.id}`, { testedDate: DEMO_TESTED_RUNS[run.code] });
  return new Map(named.map((run) => [run.code, run.id]));
}

async function seedProposal(
  { lead, tester, secondTester }: Callers,
  { classCode, run, end, ...ask }: DemoProposal,
  runId: number,
  models: readonly CatalogModelDTO[],
): Promise<void> {
  const model = models.find((m) => m.classes.some((c) => c.code === classCode));
  // Another catalog than that of the demo.
  if (!model) return;
  const { classes } = await lead<CatalogModelDetailDTO>('GET', `/catalog/models/${model.id}`);
  const cls = classes.find((c) => c.code === classCode)!;
  const current = cls.periods.find((p) => p.validTo === null);
  if (ask.kind === 'id_correction' && !current) return;
  const sender = run === null ? secondTester : tester;
  const { id } = await sender<CatalogProposalDTO>('POST', '/catalog/proposals', {
    kind: ask.kind,
    ...ask.ids,
    label: ask.label,
    note: ask.note,
    classId: cls.id,
    runId,
    currentPeriodId: current?.id ?? null,
    wrongConfigurationId: ask.kind === 'id_correction' ? current!.set.id : null,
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

/** Requests to change model data in every state, one of them from a second project. */
export async function seedProposals(
  callers: Callers,
  projectId: number,
  secondRunId: number,
): Promise<void> {
  const runIds = await seedTestDates(callers.lead, projectId);
  const models = await callers.lead<CatalogModelDTO[]>('GET', '/catalog/models');
  for (const demo of DEMO_PROPOSALS) {
    const runId = demo.run === null ? secondRunId : runIds.get(demo.run)!;
    await seedProposal(callers, demo, runId, models);
  }
}
