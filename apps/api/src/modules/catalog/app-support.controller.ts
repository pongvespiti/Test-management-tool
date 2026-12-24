import { Body, Controller, Put } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import {
  CATALOG_ERRORS,
  setAppSupportSchema,
  type CatalogModelDTO,
  type SetAppSupportInput,
} from '@tmt/shared';
import { ApiErrorCodes, CatalogPermission } from '../../common/decorators/auth.decorators.js';
import { CurrentUser } from '../../common/decorators/request.decorators.js';
import type { AuthUser } from '../../common/types/auth.js';
import { AppSupportService } from './app-support.service.js';
import { CATALOG_NOT_FOUND } from './catalog.errors.js';

/** The app support of one model or many; it is read with the models. */
@ApiTags('Product catalog')
@Controller('catalog/app-support')
export class AppSupportController {
  constructor(private readonly support: AppSupportService) {}

  @Put()
  @CatalogPermission('edit')
  @ApiErrorCodes(
    CATALOG_NOT_FOUND.model,
    CATALOG_ERRORS.badAppVersion,
    CATALOG_ERRORS.changed,
    CATALOG_ERRORS.modelRetired,
    CATALOG_ERRORS.versionRetired,
    CATALOG_ERRORS.versionReleased,
    CATALOG_ERRORS.versionNotReleased,
    CATALOG_ERRORS.reasonRequired,
  )
  save(
    @CurrentUser() me: AuthUser,
    @Body({ schema: setAppSupportSchema }) body: SetAppSupportInput,
  ): Promise<CatalogModelDTO[]> {
    return this.support.save(me, body);
  }
}
