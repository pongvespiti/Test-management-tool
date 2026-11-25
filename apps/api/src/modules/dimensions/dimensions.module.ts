import { Module } from '@nestjs/common';
import { DeviceLibraryController } from './device-library.controller.js';
import { DimensionsService } from './dimensions.service.js';

/** Device library behind the run environment labels (Type → Unit model → SW ID, Platform → Mobile …). */
@Module({
  controllers: [DeviceLibraryController],
  providers: [DimensionsService],
  exports: [DimensionsService],
})
export class DimensionsModule {}
