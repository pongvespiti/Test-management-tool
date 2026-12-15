import { Module } from '@nestjs/common';
import { DefectTeamsController } from './defect-teams.controller.js';
import { DefectTeamsService } from './defect-teams.service.js';

/** Fixing teams of a project; read helpers for other modules: `defect-teams.queries.ts`. */
@Module({
  controllers: [DefectTeamsController],
  providers: [DefectTeamsService],
})
export class DefectTeamsModule {}
