import { Body, Controller, Delete, Get, Param, Patch, Post, Put } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import {
  copyTestPlanSchema,
  createTestPlanRowSchema,
  moveSchema,
  printSetupSchema,
  rowMarkSchema,
  testPlanTopicSchema,
  updateTestPlanRowSchema,
  type CopyTestPlanInput,
  type CreateTestPlanRowInput,
  type MoveInput,
  type PrintSetup,
  type RowMarkInput,
  type TestPlanDocDTO,
  type TestPlanTopicInput,
  type UpdateTestPlanRowInput,
} from '@tmt/shared';
import { ApiErrorCodes, ProjectPermission } from '../../common/decorators/auth.decorators.js';
import { CurrentProject, CurrentUser } from '../../common/decorators/request.decorators.js';
import { ID } from '../../common/http/params.js';
import type { AuthUser, ProjectContext } from '../../common/types/auth.js';
import { TestPlanService } from './test-plan.service.js';

/** A plan's own test plan table; every write answers the whole table. */
@ApiTags('Plans')
@Controller('projects/:projectId/plans/:planId/test-plan')
export class TestPlanController {
  constructor(private readonly testPlan: TestPlanService) {}

  @Get()
  @ProjectPermission('read')
  @ApiErrorCodes('PLAN_NOT_FOUND')
  get(
    @CurrentProject() ctx: ProjectContext,
    @Param('planId', ID) planId: number,
  ): Promise<TestPlanDocDTO> {
    return this.testPlan.get(ctx, planId);
  }

  @Post('topics')
  @ProjectPermission('editReports')
  @ApiErrorCodes('PLAN_NOT_FOUND', 'PLAN_LOCKED')
  addTopic(
    @CurrentProject() ctx: ProjectContext,
    @CurrentUser() me: AuthUser,
    @Param('planId', ID) planId: number,
    @Body({ schema: testPlanTopicSchema }) body: TestPlanTopicInput,
  ): Promise<TestPlanDocDTO> {
    return this.testPlan.addTopic(ctx, me, planId, body);
  }

  @Patch('topics/:topicId')
  @ProjectPermission('editReports')
  @ApiErrorCodes('PLAN_NOT_FOUND', 'TEST_PLAN_TOPIC_NOT_FOUND', 'PLAN_LOCKED')
  renameTopic(
    @CurrentProject() ctx: ProjectContext,
    @CurrentUser() me: AuthUser,
    @Param('planId', ID) planId: number,
    @Param('topicId', ID) topicId: number,
    @Body({ schema: testPlanTopicSchema }) body: TestPlanTopicInput,
  ): Promise<TestPlanDocDTO> {
    return this.testPlan.renameTopic(ctx, me, planId, topicId, body);
  }

  @Delete('topics/:topicId')
  @ProjectPermission('editReports')
  @ApiErrorCodes('PLAN_NOT_FOUND', 'TEST_PLAN_TOPIC_NOT_FOUND', 'PLAN_LOCKED')
  deleteTopic(
    @CurrentProject() ctx: ProjectContext,
    @CurrentUser() me: AuthUser,
    @Param('planId', ID) planId: number,
    @Param('topicId', ID) topicId: number,
  ): Promise<TestPlanDocDTO> {
    return this.testPlan.deleteTopic(ctx, me, planId, topicId);
  }

  @Post('topics/:topicId/move')
  @ProjectPermission('editReports')
  @ApiErrorCodes('PLAN_NOT_FOUND', 'TEST_PLAN_TOPIC_NOT_FOUND', 'PLAN_LOCKED')
  moveTopic(
    @CurrentProject() ctx: ProjectContext,
    @CurrentUser() me: AuthUser,
    @Param('planId', ID) planId: number,
    @Param('topicId', ID) topicId: number,
    @Body({ schema: moveSchema }) body: MoveInput,
  ): Promise<TestPlanDocDTO> {
    return this.testPlan.moveTopic(ctx, me, planId, topicId, body);
  }

  @Post('rows')
  @ProjectPermission('editReports')
  @ApiErrorCodes('PLAN_NOT_FOUND', 'TEST_PLAN_TOPIC_NOT_FOUND', 'PLAN_LOCKED')
  addRow(
    @CurrentProject() ctx: ProjectContext,
    @CurrentUser() me: AuthUser,
    @Param('planId', ID) planId: number,
    @Body({ schema: createTestPlanRowSchema }) body: CreateTestPlanRowInput,
  ): Promise<TestPlanDocDTO> {
    return this.testPlan.addRow(ctx, me, planId, body);
  }

  @Patch('rows/:rowId')
  @ProjectPermission('editReports')
  @ApiErrorCodes('PLAN_NOT_FOUND', 'TEST_PLAN_ROW_NOT_FOUND', 'SUITE_NOT_FOUND', 'PLAN_LOCKED')
  updateRow(
    @CurrentProject() ctx: ProjectContext,
    @CurrentUser() me: AuthUser,
    @Param('planId', ID) planId: number,
    @Param('rowId', ID) rowId: number,
    @Body({ schema: updateTestPlanRowSchema }) body: UpdateTestPlanRowInput,
  ): Promise<TestPlanDocDTO> {
    return this.testPlan.updateRow(ctx, me, planId, rowId, body);
  }

  @Delete('rows/:rowId')
  @ProjectPermission('editReports')
  @ApiErrorCodes('PLAN_NOT_FOUND', 'TEST_PLAN_ROW_NOT_FOUND', 'PLAN_LOCKED')
  deleteRow(
    @CurrentProject() ctx: ProjectContext,
    @CurrentUser() me: AuthUser,
    @Param('planId', ID) planId: number,
    @Param('rowId', ID) rowId: number,
  ): Promise<TestPlanDocDTO> {
    return this.testPlan.deleteRow(ctx, me, planId, rowId);
  }

  @Post('rows/:rowId/move')
  @ProjectPermission('editReports')
  @ApiErrorCodes('PLAN_NOT_FOUND', 'TEST_PLAN_ROW_NOT_FOUND', 'PLAN_LOCKED')
  moveRow(
    @CurrentProject() ctx: ProjectContext,
    @CurrentUser() me: AuthUser,
    @Param('planId', ID) planId: number,
    @Param('rowId', ID) rowId: number,
    @Body({ schema: moveSchema }) body: MoveInput,
  ): Promise<TestPlanDocDTO> {
    return this.testPlan.moveRow(ctx, me, planId, rowId, body);
  }

  /** The caller's own "reviewed" mark (lead or manager). */
  @Post('rows/:rowId/mark')
  @ProjectPermission('read')
  @ApiErrorCodes('PLAN_NOT_FOUND', 'TEST_PLAN_ROW_NOT_FOUND')
  markRow(
    @CurrentProject() ctx: ProjectContext,
    @CurrentUser() me: AuthUser,
    @Param('planId', ID) planId: number,
    @Param('rowId', ID) rowId: number,
    @Body({ schema: rowMarkSchema }) body: RowMarkInput,
  ): Promise<TestPlanDocDTO> {
    return this.testPlan.markRow(ctx, me, planId, rowId, body.on);
  }

  /** Copies another step's table into this plan while nobody has edited this one. */
  @Post('copy')
  @ProjectPermission('editReports')
  @ApiErrorCodes('PLAN_NOT_FOUND', 'TEST_PLAN_NOT_EMPTY', 'PLAN_LOCKED')
  copy(
    @CurrentProject() ctx: ProjectContext,
    @CurrentUser() me: AuthUser,
    @Param('planId', ID) planId: number,
    @Body({ schema: copyTestPlanSchema }) body: CopyTestPlanInput,
  ): Promise<TestPlanDocDTO> {
    return this.testPlan.copy(ctx, me, planId, body.fromPlanId);
  }

  /** Page setup of the printout and Excel export (does not clear signatures; allowed when completed). */
  @Put('print-setup')
  @ProjectPermission('writePlans')
  @ApiErrorCodes('PLAN_NOT_FOUND')
  savePrintSetup(
    @CurrentProject() ctx: ProjectContext,
    @Param('planId', ID) planId: number,
    @Body({ schema: printSetupSchema }) body: PrintSetup,
  ): Promise<PrintSetup> {
    return this.testPlan.savePrintSetup(ctx, planId, body);
  }
}
