import { Module } from '@nestjs/common';
import { TestPlanController } from './test-plan.controller.js';
import { TestPlanService } from './test-plan.service.js';

/** A plan's own test plan table (topics, sub-topic rows, generated values, copy between steps). */
@Module({
  controllers: [TestPlanController],
  providers: [TestPlanService],
})
export class TestPlanModule {}
