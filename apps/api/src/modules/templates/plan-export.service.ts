import { Injectable } from '@nestjs/common';
import { renderReport } from '@tmt/excel';
import {
  PLAN_REVIEW_TOPIC,
  resolveDeviceTableSettings,
  resolvePrintSetup,
  safeFileName,
  shownDeviceTable,
  type AttachmentDTO,
} from '@tmt/shared';
import { loadSignBoxes } from './sign-boxes.js';
import type { ReportPicture } from '@tmt/excel';
import { StorageService } from '../storage/storage.service.js';

/** Picture types ExcelJS can place in a workbook. */
const PICTURE_EXT: Record<string, string> = {
  'image/png': 'png',
  'image/jpeg': 'jpeg',
  'image/gif': 'gif',
};
import { AppConfig } from '../../config/app-config.js';
import type { ProjectContext } from '../../common/types/auth.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import { libraryOfRow } from '../dimensions/dimensions.service.js';
import { getPlanInProject } from '../execution/execution.queries.js';
import { buildPlanReportData, type PlanReportData, type ReportScope } from './report-data.js';
import { testPlanWorkbook } from './test-plan-xlsx.js';
import { TemplatesService, withTemplateErrors } from './templates.service.js';

/** Plan test report filled into the controlled Excel form (T12, ADR-002). */
@Injectable()
export class PlanExportService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly config: AppConfig,
    private readonly templates: TemplatesService,
    private readonly storage: StorageService,
  ) {}

  /** Puts the pictures of the test plan table into the topic rows (built-in layout only). */
  private async withPictures(data: PlanReportData): Promise<PlanReportData> {
    const rows = data.testPlanDoc.topics.flatMap((t) => t.rows);
    if (rows.length === 0 || !data.topics) return data;
    const load = async (list: AttachmentDTO[]): Promise<ReportPicture[]> => {
      const out: ReportPicture[] = [];
      for (const a of list) {
        const ext = PICTURE_EXT[a.mimeType];
        if (!ext) continue;
        const file = await this.prisma.db.attachment.findUnique({ where: { id: a.id } });
        if (!file || !(await this.storage.exists(file.storageKey))) continue;
        out.push({
          fileName: a.fileName,
          extension: ext,
          buffer: await this.storage.readBuffer(file.storageKey),
        });
      }
      return out;
    };
    const topics = [];
    for (const [i, t] of data.topics.entries()) {
      const row = rows[i];
      topics.push(
        row
          ? {
              ...t,
              pictures: {
                environment: await load(row.pictures.environment),
                device: await load(row.pictures.device),
              },
            }
          : t,
      );
    }
    return { ...data, topics };
  }

  /**
   * `templateId` 0/omitted = the plan's template, else the project default, else built-in.
   * `scope` narrows the file to one topic / sub-topic or one test run.
   */
  async export(
    ctx: ProjectContext,
    planId: number,
    templateId?: number,
    scope: ReportScope = {},
  ): Promise<{ fileName: string; buffer: Buffer }> {
    const plan = await getPlanInProject(this.prisma.db, ctx.id, planId);
    const template = await this.templates.resolveTemplate(ctx.id, {
      templateId: templateId ? templateId : undefined,
      planTemplateId: plan.templateId,
    });
    const data = await buildPlanReportData(this.prisma.db, {
      project: { name: ctx.name, key: ctx.key },
      plan,
      timezone: this.config.reportTimezone,
      scope,
    });
    const buffer = await withTemplateErrors(() =>
      renderReport(template.buffer, { runSheet: template.runSheet }, data),
    );
    const report = data.report;
    const name =
      report && report.scope !== 'Test plan'
        ? `${report.docNo || plan.docNo} ${report.scope === 'Test run' ? report.runs : report.topic}`
        : `${plan.docNo} ${plan.title}`;
    return { fileName: `${safeFileName(name, 'test-report')}.xlsx`, buffer };
  }

  /**
   * The test plan form: every topic and sub-topic with purpose, category, devices of its runs,
   * testers, result and report number. `templateId` 0/omitted = built-in layout, else that
   * template (it uses `${table:topics.*}`; a run sheet, if any, gets one copy per run).
   */
  async testPlan(
    ctx: ProjectContext,
    planId: number,
    templateId?: number,
    blank = false,
  ): Promise<{ fileName: string; buffer: Buffer }> {
    const plan = await getPlanInProject(this.prisma.db, ctx.id, planId);
    const data = await buildPlanReportData(this.prisma.db, {
      project: { name: ctx.name, key: ctx.key },
      plan,
      timezone: this.config.reportTimezone,
    });
    let buffer: Buffer;
    if (templateId) {
      const template = await this.templates.resolveTemplate(ctx.id, { templateId });
      buffer = await withTemplateErrors(() =>
        renderReport(template.buffer, { runSheet: template.runSheet }, data),
      );
    } else {
      const rows = data.testPlanDoc.topics.flatMap((t) => t.rows);
      const project = await this.prisma.db.project.findUniqueOrThrow({
        where: { id: ctx.id },
        select: { deviceLibrary: true, envDimensions: true, deviceTableSettings: true },
      });
      buffer = await testPlanWorkbook(
        await this.withPictures(data),
        await loadSignBoxes(
          this.prisma.db,
          plan.id,
          PLAN_REVIEW_TOPIC,
          blank,
          this.config.reportTimezone,
        ),
        {
          tables: rows.map((r) => shownDeviceTable(r)),
          rowIds: rows.map((r) => r.id),
          setup: resolvePrintSetup(data.testPlanDoc.printSetup),
          library: libraryOfRow(project).library,
          colors: resolveDeviceTableSettings(project.deviceTableSettings).colors,
        },
      );
    }
    return {
      fileName: `${safeFileName(`Test plan ${data.release?.name ?? plan.title}`, 'test-plan')}.xlsx`,
      buffer,
    };
  }
}
