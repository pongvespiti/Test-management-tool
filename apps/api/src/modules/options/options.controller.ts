import { Controller, Get } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import type { OptionsDTO } from '@tmt/shared';
import { TechnicianAllowed } from '../../common/decorators/auth.decorators.js';
import { OptionsService } from './options.service.js';

/** Choice lists and limits for the web app (any signed-in account). */
@ApiTags('Options')
@Controller('options')
@TechnicianAllowed()
export class OptionsController {
  constructor(private readonly options: OptionsService) {}

  @Get()
  get(): OptionsDTO {
    return this.options.get();
  }
}
