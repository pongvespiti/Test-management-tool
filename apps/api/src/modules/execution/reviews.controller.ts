import { Body, Controller, Get, Param, Post } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { reviewTopicSchema, type ReportReviewDTO, type ReviewTopicInput } from '@tmt/shared';
import { ApiErrorCodes, ProjectPermission } from '../../common/decorators/auth.decorators.js';
import { CurrentProject, CurrentUser } from '../../common/decorators/request.decorators.js';
import { ID } from '../../common/http/params.js';
import type { AuthUser, ProjectContext } from '../../common/types/auth.js';
import { ReviewsService } from './reviews.service.js';

/** Review status of the test reports of a plan and of its test plan document (`topic: '@plan'`). */
@ApiTags('Plans')
@Controller('projects/:projectId/plans/:planId/reviews')
export class ReviewsController {
  constructor(private readonly reviews: ReviewsService) {}

  @Get()
  @ProjectPermission('read')
  @ApiErrorCodes('PLAN_NOT_FOUND')
  list(
    @CurrentProject() ctx: ProjectContext,
    @Param('planId', ID) planId: number,
  ): Promise<ReportReviewDTO[]> {
    return this.reviews.list(ctx, planId);
  }

  /** Creates the review row of a report when missing (its id is what comments hang on). */
  @Post()
  @ProjectPermission('commentReports')
  @ApiErrorCodes('PLAN_NOT_FOUND', 'TOPIC_NOT_FOUND')
  ensure(
    @CurrentProject() ctx: ProjectContext,
    @Param('planId', ID) planId: number,
    @Body({ schema: reviewTopicSchema }) body: ReviewTopicInput,
  ): Promise<ReportReviewDTO> {
    return this.reviews.ensure(ctx, planId, body.topic);
  }

  @Post('approve')
  @ProjectPermission('approveReports')
  @ApiErrorCodes('PLAN_NOT_FOUND', 'TOPIC_NOT_FOUND')
  approve(
    @CurrentProject() ctx: ProjectContext,
    @CurrentUser() me: AuthUser,
    @Param('planId', ID) planId: number,
    @Body({ schema: reviewTopicSchema }) body: ReviewTopicInput,
  ): Promise<ReportReviewDTO> {
    return this.reviews.approve(ctx, me, planId, body.topic);
  }

  @Post('unapprove')
  @ProjectPermission('approveReports')
  @ApiErrorCodes('PLAN_NOT_FOUND', 'TOPIC_NOT_FOUND')
  unapprove(
    @CurrentProject() ctx: ProjectContext,
    @CurrentUser() me: AuthUser,
    @Param('planId', ID) planId: number,
    @Body({ schema: reviewTopicSchema }) body: ReviewTopicInput,
  ): Promise<ReportReviewDTO> {
    return this.reviews.unapprove(ctx, me, planId, body.topic);
  }
}
