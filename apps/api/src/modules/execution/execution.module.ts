import { Module } from '@nestjs/common';
import { DimensionsModule } from '../dimensions/dimensions.module.js';
import { RunUnitsModule } from '../run-units/run-units.module.js';
import { PlansController } from './plans.controller.js';
import { PlansService } from './plans.service.js';
import { ResultsController } from './results.controller.js';
import { ResultsService } from './results.service.js';
import { ResultUndoService } from './result-undo.service.js';
import { RunChangesService } from './run-changes.service.js';
import { RunHandBackService } from './run-hand-back.service.js';
import { RunReportService } from './run-report.service.js';
import { ReviewsController } from './reviews.controller.js';
import { ReviewsService } from './reviews.service.js';
import { RunsController } from './runs.controller.js';
import { RunsService } from './runs.service.js';
import { TimeEntriesController } from './time-entries.controller.js';
import { TimeEntriesService } from './time-entries.service.js';
import { TopicSummaryController } from './topic-summary.controller.js';
import { TopicSummaryService } from './topic-summary.service.js';

/**
 * Test execution: plans (doc numbers, complete/reopen, sign-off), runs (create from library
 * selection, re-run, duplicate), run cases (results, step results, bulk, assignment), matrix and
 * the run report (JSON + Excel). Shared read helpers live in `execution.queries.ts`.
 */
@Module({
  imports: [DimensionsModule, RunUnitsModule],
  controllers: [
    PlansController,
    TopicSummaryController,
    ReviewsController,
    RunsController,
    ResultsController,
    TimeEntriesController,
  ],
  providers: [
    PlansService,
    RunsService,
    RunChangesService,
    ResultsService,
    ResultUndoService,
    RunHandBackService,
    TimeEntriesService,
    RunReportService,
    TopicSummaryService,
    ReviewsService,
  ],
  exports: [PlansService, RunsService, ResultsService],
})
export class ExecutionModule {}
