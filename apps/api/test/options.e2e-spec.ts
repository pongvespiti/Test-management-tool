/**
 * GET /options: choice lists and limits for the web, from the backend only.
 */
import { afterAll, beforeAll, describe, expect, it } from '@jest/globals';
import type { OptionsDTO } from '@tmt/shared';
import { anon, createTestApp, createUser, expectBody, login, type TestApp } from './helpers.js';

let t: TestApp;

beforeAll(async () => {
  t = await createTestApp({
    reportPeriodDays: [7, 60],
    reportDefaultDays: 60,
    tokenExpiryDays: [14, 60],
    tokenDefaultExpiryDays: 14,
    notificationPollSeconds: 30,
    timerIdleMinutes: 7,
    dateYearsAhead: 4,
    publicUrl: 'https://tmt.example.com',
  });
  await createUser(t.prisma, 'ann');
  await createUser(t.prisma, 'tech', { isTechnician: true });
});

afterAll(async () => {
  await t.close();
});

describe('GET /options', () => {
  it('gives signed-in users the lists and limits from the configuration', async () => {
    const ann = await login(t, 'ann');
    const body = expectBody<OptionsDTO>(await ann.get('/options'), 200);
    expect(body).toEqual({
      testPlanResults: [
        'PASS',
        'PASS WITH CONDITION',
        'NOT PASS',
        'IN PROGRESS',
        'NOT STARTED',
        '-',
      ],
      topicSummaryResults: [
        'PASS',
        'PASS WITH CONDITION',
        'NOT PASS',
        'IN PROGRESS',
        'NOT STARTED',
      ],
      reportPeriods: { days: [7, 60], defaultDays: 60 },
      tokenExpiry: { days: [14, 60], defaultDays: 14 },
      paging: {
        notificationPageSize: 100,
        notificationPreviewSize: 8,
        caseSearchHits: 8,
        caseLinkHits: 20,
        listPageSizes: [25, 50, 100],
        listDefaultPageSize: 25,
      },
      team: { assignMaxRuns: 200 },
      notificationPollSeconds: 30,
      timer: { idleMinutes: 7, entryKinds: ['setup', 'other'] },
      resultRetrySeconds: 15,
      resultUndoSeconds: 10,
      publicUrl: 'https://tmt.example.com',
      myWorkRanges: ['day', 'week', 'month'],
      runCaseStatuses: ['ready', 'in_review', 'draft'],
      fieldTypes: ['text', 'longtext', 'select'],
      caseTemplates: ['text', 'steps'],
      limits: {
        maxEnvRows: 80,
        maxSuiteFields: 40,
        maxEnvPins: 4,
        maxCaseSteps: 200,
        maxDefectCopyAttachments: 20,
        maxDefectTeams: 30,
        maxDefectTeamMembers: 50,
        maxSharedSteps: 100,
        maxActiveTokens: 20,
        maxUploadBytes: t.config.maxUploadBytes,
        maxAttachmentBytes: t.config.maxAttachmentBytes,
        maxDeviceTableColumns: 20,
        maxDeviceTableRows: 300,
        maxLibraryNote: 500,
        maxMatrixBuilds: 8,
        maxTimeEntryMinutes: 1440,
        maxTimeEntryNote: 500,
        minDefectStuckDays: 1,
        maxDefectStuckDays: 365,
        dateYearsAhead: 4,
        runListPercent: { min: 25, max: 60, default: 40, step: 5 },
        catalog: {
          maxModelCode: 40,
          maxGen: 40,
          maxRemark: 1000,
          maxMarkets: 50,
          minMarketCode: 2,
          maxMarketCode: 10,
          minSize: 1,
          maxSize: 999,
          maxUnitId: 40,
          maxReason: 500,
          minStartDate: '1990-01-01',
          maxFunctionName: 80,
          maxFunctionGroup: 60,
          maxRemoteCode: 80,
          maxManualUrl: 1000,
          maxSearch: 200,
          maxCompareModels: 20,
          maxChangePointText: 500,
          maxChangePoints: 50,
          maxBulkSpecChanges: 10_000,
          maxServerChanges: 5000,
          maxVersionName: 20,
          maxAppSupportModels: 500,
          boardCardsShown: 4,
        },
      },
      colors: { presets: expect.arrayContaining(['#1B365D']), minContrast: 4.5 },
      values: {
        casePriorities: ['critical', 'high', 'medium', 'low'],
        caseTypes: ['Normal', 'Abnormal', 'Boundary'],
        caseStatuses: ['draft', 'in_review', 'ready', 'deprecated'],
        resultStatuses: ['untested', 'ok', 'ng', 'ok_cond', 'blocked', 'nt', 'na'],
        planStatuses: ['draft', 'in_progress', 'completed'],
        defectStatuses: [
          'new',
          'open',
          'assigned',
          'in_progress',
          'resolved',
          'ready_for_verification',
          'closed',
          'reopened',
          'rejected',
        ],
        defectSeverities: ['critical', 'major', 'minor', 'trivial'],
        defectPriorities: ['high', 'medium', 'low'],
        defectSorts: ['updated', 'created', 'severity', 'priority', 'oldest'],
        caseSorts: ['id', 'title', 'owner', 'updated'],
        deviceKinds: ['unit', 'phone', 'router', 'other'],
        deviceStatuses: ['available', 'in_use', 'repair'],
        sessionStatuses: ['planned', 'in_progress', 'completed'],
        catalogMarketStatuses: ['new', 'current', 'discontinued'],
        catalogFitments: ['built_in', 'option', 'unknown'],
        catalogSetLabels: ['develop', 'final'],
        catalogChangeDecisions: ['test_again', 'no_new_test'],
        catalogAppStatuses: ['supported', 'planned', 'not_planned'],
        catalogSpecValues: ['read_write', 'read_only', 'not_supported', 'unknown'],
        catalogControlPaths: ['app', 'remote'],
        catalogProposalKinds: ['id_correction', 'new_configuration'],
        catalogProposalStatuses: ['waiting', 'approved', 'rejected', 'withdrawn'],
      },
      defectViews: [
        { id: 'open', statuses: ['new', 'open', 'assigned', 'reopened'] },
        { id: 'in_progress', statuses: ['in_progress'] },
        { id: 'verify', statuses: ['resolved', 'ready_for_verification'] },
        { id: 'closed', statuses: ['closed', 'rejected'] },
      ],
    });
  });

  it('is open to technician accounts', async () => {
    const tech = await login(t, 'tech');
    expect((await tech.get('/options')).status).toBe(200);
  });

  it('refuses anonymous callers', async () => {
    expect((await anon(t).get('/api/v1/options')).status).toBe(401);
  });
});
