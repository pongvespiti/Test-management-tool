import { Injectable } from '@nestjs/common';
import {
  CASE_PRIORITIES,
  CASE_STATUSES,
  CASE_TEMPLATES,
  CASE_TYPES,
  DEFECT_PRIORITIES,
  DEFECT_QUICK_VIEWS,
  DEFECT_SEVERITIES,
  DEFECT_SORTS,
  DEFECT_STATUSES,
  PLAN_STATUSES,
  RESULT_STATUSES,
  COLOR_PRESETS,
  FIELD_TYPES,
  MAX_DEVICE_TABLE_COLUMNS,
  MAX_DEVICE_TABLE_ROWS,
  MAX_LIBRARY_NOTE,
  MAX_MATRIX_BUILDS,
  CASE_LINK_HITS,
  CASE_SEARCH_HITS,
  MAX_ACTIVE_TOKENS,
  MAX_CASE_STEPS,
  MAX_DEFECT_TEAMS,
  MAX_ENV_ROWS,
  MAX_SHARED_STEPS,
  NOTIFICATION_PAGE_SIZE,
  NOTIFICATION_PREVIEW_SIZE,
  MAX_SUITE_FIELDS,
  MY_WORK_RANGES,
  MIN_CONTRAST,
  RUN_CASE_STATUSES,
  TEST_PLAN_RESULTS,
  TOPIC_SUMMARY_RESULTS,
  type OptionsDTO,
} from '@tmt/shared';
import { AppConfig } from '../../config/app-config.js';

/** Builds the choice lists and limits the web shows, from shared enums and the configuration. */
@Injectable()
export class OptionsService {
  constructor(private readonly config: AppConfig) {}

  get(): OptionsDTO {
    return {
      testPlanResults: [...TEST_PLAN_RESULTS],
      topicSummaryResults: [...TOPIC_SUMMARY_RESULTS],
      reportPeriods: {
        days: [...this.config.reportPeriodDays],
        defaultDays: this.config.reportDefaultDays,
      },
      tokenExpiry: {
        days: [...this.config.tokenExpiryDays],
        defaultDays: this.config.tokenDefaultExpiryDays,
      },
      paging: {
        notificationPageSize: NOTIFICATION_PAGE_SIZE,
        notificationPreviewSize: NOTIFICATION_PREVIEW_SIZE,
        caseSearchHits: CASE_SEARCH_HITS,
        caseLinkHits: CASE_LINK_HITS,
        listPageSizes: [...this.config.listPageSizes],
        listDefaultPageSize: this.config.listDefaultPageSize,
      },
      notificationPollSeconds: this.config.notificationPollSeconds,
      publicUrl: this.config.publicUrl,
      myWorkRanges: [...MY_WORK_RANGES],
      runCaseStatuses: [...RUN_CASE_STATUSES],
      fieldTypes: [...FIELD_TYPES],
      caseTemplates: [...CASE_TEMPLATES],
      limits: {
        maxEnvRows: MAX_ENV_ROWS,
        maxSuiteFields: MAX_SUITE_FIELDS,
        maxCaseSteps: MAX_CASE_STEPS,
        maxSharedSteps: MAX_SHARED_STEPS,
        maxActiveTokens: MAX_ACTIVE_TOKENS,
        maxUploadBytes: this.config.maxUploadBytes,
        maxAttachmentBytes: this.config.maxAttachmentBytes,
        maxDeviceTableColumns: MAX_DEVICE_TABLE_COLUMNS,
        maxDeviceTableRows: MAX_DEVICE_TABLE_ROWS,
        maxLibraryNote: MAX_LIBRARY_NOTE,
        maxMatrixBuilds: MAX_MATRIX_BUILDS,
        maxDefectTeams: MAX_DEFECT_TEAMS,
      },
      colors: { presets: [...COLOR_PRESETS], minContrast: MIN_CONTRAST },
      values: {
        casePriorities: [...CASE_PRIORITIES],
        caseTypes: [...CASE_TYPES],
        caseStatuses: [...CASE_STATUSES],
        resultStatuses: [...RESULT_STATUSES],
        planStatuses: [...PLAN_STATUSES],
        defectStatuses: [...DEFECT_STATUSES],
        defectSeverities: [...DEFECT_SEVERITIES],
        defectPriorities: [...DEFECT_PRIORITIES],
        defectSorts: [...DEFECT_SORTS],
      },
      defectViews: DEFECT_QUICK_VIEWS.map((v) => ({ id: v.id, statuses: [...v.statuses] })),
    };
  }
}
