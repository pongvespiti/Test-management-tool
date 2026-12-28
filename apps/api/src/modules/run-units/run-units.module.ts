import { Module } from '@nestjs/common';
import { CatalogModule } from '../catalog/catalog.module.js';
import { DimensionsModule } from '../dimensions/dimensions.module.js';
import { RunUnitWriterService } from './run-unit-writer.service.js';
import { RunUnitsController } from './run-units.controller.js';
import { RunUnitsService } from './run-units.service.js';

/**
 * The unit a run tested: its class, the IDs as read, and the SW/EEPROM set of the product catalog
 * they are linked to, or the request they wait for.
 */
@Module({
  imports: [CatalogModule, DimensionsModule],
  controllers: [RunUnitsController],
  providers: [RunUnitsService, RunUnitWriterService],
  exports: [RunUnitsService],
})
export class RunUnitsModule {}
