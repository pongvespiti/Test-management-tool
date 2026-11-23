import { Injectable } from '@nestjs/common';
import { renderReport } from '@tmt/excel';
import { safeFileName, type TestPlanFormDTO } from '@tmt/shared';
import { AppConfig } from '../../config/app-config.js';
import type { ProjectContext } from '../../common/types/auth.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import { getPlanInProject } from '../execution/execution.queries.js';
import { buildPlanReportData, type ReportScope } from './report-data.js';
import { testPlanWorkbook } from './test-plan-xlsx.js';
import { TemplatesService, withTemplateErrors } from './templates.service.js';

/** Plan test report filled into the controlled Excel form (T12, ADR-002). */
@Injectable()
export class PlanExportService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly config: AppConfig,
    private readonly templates: TemplatesService,
  ) {}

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

  /** Rows of the test plan form with their generated and typed values (for editing in the app). */
  async testPlanForm(ctx: ProjectContext, planId: number): Promise<TestPlanFormDTO> {
    const plan = await getPlanInProject(this.prisma.db, ctx.id, planId);
    const data = await buildPlanReportData(this.prisma.db, {
      project: { name: ctx.name, key: ctx.key },
      plan,
      timezone: this.config.reportTimezone,
    });
    return { rows: data.testPlanRows };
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
      buffer = await testPlanWorkbook(data);
    }
    return {
      fileName: `${safeFileName(`Test plan ${data.release?.name ?? plan.title}`, 'test-plan')}.xlsx`,
      buffer,
    };
  }
}
