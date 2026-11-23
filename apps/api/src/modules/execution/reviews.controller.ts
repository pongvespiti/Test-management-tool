import { Body, Controller, Get, Param, Post, Res, StreamableFile } from '@nestjs/common';
import type { Response } from 'express';
import { z } from 'zod';
import { ApiProduces, ApiTags } from '@nestjs/swagger';
import {
  SIGN_SLOTS,
  approveReviewSchema,
  reviewTopicSchema,
  type ApproveReviewInput,
  type ReportReviewDTO,
  type ReviewTopicInput,
  type SignSlot,
} from '@tmt/shared';
import { ApiErrorCodes, ProjectPermission } from '../../common/decorators/auth.decorators.js';
import { CurrentProject, CurrentUser } from '../../common/decorators/request.decorators.js';
import { ID } from '../../common/http/params.js';
import type { AuthUser, ProjectContext } from '../../common/types/auth.js';
import { imageType } from '../../common/http/image-type.js';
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

  /** Make: the tester submits the report for review with their signature. */
  @Post('submit')
  @ProjectPermission('submitReports')
  @ApiErrorCodes('PLAN_NOT_FOUND', 'TOPIC_NOT_FOUND', 'SIGNATURE_REQUIRED', 'ALREADY_SIGNED')
  submit(
    @CurrentProject() ctx: ProjectContext,
    @CurrentUser() me: AuthUser,
    @Param('planId', ID) planId: number,
    @Body({ schema: reviewTopicSchema }) body: ReviewTopicInput,
  ): Promise<ReportReviewDTO> {
    return this.reviews.sign(ctx, me, planId, body.topic, 'submit');
  }

  @Post('check')
  @ProjectPermission('checkReports')
  @ApiErrorCodes(
    'PLAN_NOT_FOUND',
    'TOPIC_NOT_FOUND',
    'SIGNATURE_REQUIRED',
    'ALREADY_SIGNED',
    'NOT_SUBMITTED',
  )
  check(
    @CurrentProject() ctx: ProjectContext,
    @CurrentUser() me: AuthUser,
    @Param('planId', ID) planId: number,
    @Body({ schema: reviewTopicSchema }) body: ReviewTopicInput,
  ): Promise<ReportReviewDTO> {
    return this.reviews.sign(ctx, me, planId, body.topic, 'check');
  }

  /** Managers; admins only with `forUserId` = a manager of the project. */
  @Post('approve')
  @ProjectPermission('read')
  @ApiErrorCodes(
    'PLAN_NOT_FOUND',
    'TOPIC_NOT_FOUND',
    'SIGNATURE_REQUIRED',
    'ALREADY_SIGNED',
    'APPROVE_FOR_REQUIRED',
  )
  approve(
    @CurrentProject() ctx: ProjectContext,
    @CurrentUser() me: AuthUser,
    @Param('planId', ID) planId: number,
    @Body({ schema: approveReviewSchema }) body: ApproveReviewInput,
  ): Promise<ReportReviewDTO> {
    return this.reviews.sign(ctx, me, planId, body.topic, 'approve', body.forUserId);
  }

  /** Clears the three boxes. */
  @Post('reset')
  @ProjectPermission('resetReports')
  @ApiErrorCodes('PLAN_NOT_FOUND', 'TOPIC_NOT_FOUND')
  reset(
    @CurrentProject() ctx: ProjectContext,
    @CurrentUser() me: AuthUser,
    @Param('planId', ID) planId: number,
    @Body({ schema: reviewTopicSchema }) body: ReviewTopicInput,
  ): Promise<ReportReviewDTO> {
    return this.reviews.reset(ctx, me, planId, body.topic);
  }

  @Get(':reviewId/signature/:slot')
  @ProjectPermission('read')
  @ApiErrorCodes('PLAN_NOT_FOUND', 'SIGNATURE_NOT_FOUND')
  @ApiProduces('image/png')
  async signature(
    @CurrentProject() ctx: ProjectContext,
    @Param('planId', ID) planId: number,
    @Param('reviewId', ID) reviewId: number,
    @Param('slot', { schema: z.enum(SIGN_SLOTS) }) slot: SignSlot,
    @Res({ passthrough: true }) res: Response,
  ): Promise<StreamableFile> {
    const bytes = await this.reviews.signature(ctx, planId, reviewId, slot);
    res.set({
      'Content-Type': imageType(bytes),
      'Cache-Control': 'private, max-age=60',
      'X-Content-Type-Options': 'nosniff',
    });
    return new StreamableFile(bytes);
  }
}
