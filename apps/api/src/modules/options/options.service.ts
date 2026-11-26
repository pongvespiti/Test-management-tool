import { Injectable } from '@nestjs/common';
import {
  CASE_TEMPLATES,
  COLOR_PRESETS,
  FIELD_TYPES,
  MAX_DEVICE_TABLE_COLUMNS,
  MAX_DEVICE_TABLE_ROWS,
  MAX_ENV_ROWS,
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
      runCaseStatuses: [...RUN_CASE_STATUSES],
      fieldTypes: [...FIELD_TYPES],
      caseTemplates: [...CASE_TEMPLATES],
      limits: {
        maxEnvRows: MAX_ENV_ROWS,
        maxUploadBytes: this.config.maxUploadBytes,
        maxAttachmentBytes: this.config.maxAttachmentBytes,
        maxDeviceTableColumns: MAX_DEVICE_TABLE_COLUMNS,
        maxDeviceTableRows: MAX_DEVICE_TABLE_ROWS,
      },
      colors: { presets: [...COLOR_PRESETS], minContrast: MIN_CONTRAST },
    };
  }
}
