import { Module } from '@nestjs/common';
import { TeamAssignService } from './team-assign.service.js';
import { TeamController } from './team.controller.js';
import { TeamService } from './team.service.js';

/** The Team page: runs by topic, load per person and handing runs out. */
@Module({
  controllers: [TeamController],
  providers: [TeamService, TeamAssignService],
  exports: [TeamAssignService],
})
export class TeamModule {}
