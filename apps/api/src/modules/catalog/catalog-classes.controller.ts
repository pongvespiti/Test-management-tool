import { Body, Controller, Delete, HttpCode, Param, Patch, Post } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import {
  CATALOG_ERRORS,
  updateCatalogClassSchema,
  type CatalogClassDTO,
  type UpdateCatalogClassInput,
} from '@tmt/shared';
import { ApiErrorCodes, CatalogPermission } from '../../common/decorators/auth.decorators.js';
import { CurrentUser } from '../../common/decorators/request.decorators.js';
import { ID } from '../../common/http/params.js';
import type { AuthUser } from '../../common/types/auth.js';
import { CatalogClassesService } from './catalog-classes.service.js';
import { CATALOG_NOT_FOUND } from './catalog.errors.js';

/** Changes to one class; it is added at its model (`catalog/models/:modelId/classes`). */
@ApiTags('Product catalog')
@Controller('catalog/classes')
export class CatalogClassesController {
  constructor(private readonly classes: CatalogClassesService) {}

  @Patch(':classId')
  @CatalogPermission('edit')
  @ApiErrorCodes(CATALOG_NOT_FOUND.class, CATALOG_ERRORS.changed, CATALOG_ERRORS.classRetired)
  update(
    @CurrentUser() me: AuthUser,
    @Param('classId', ID) classId: number,
    @Body({ schema: updateCatalogClassSchema }) body: UpdateCatalogClassInput,
  ): Promise<CatalogClassDTO> {
    return this.classes.update(me, classId, body);
  }

  @Delete(':classId')
  @HttpCode(204)
  @CatalogPermission('edit')
  @ApiErrorCodes(CATALOG_NOT_FOUND.class, CATALOG_ERRORS.inUse)
  remove(@CurrentUser() me: AuthUser, @Param('classId', ID) classId: number): Promise<void> {
    return this.classes.remove(me, classId);
  }

  @Post(':classId/retire')
  @HttpCode(200)
  @CatalogPermission('edit')
  @ApiErrorCodes(CATALOG_NOT_FOUND.class)
  retire(
    @CurrentUser() me: AuthUser,
    @Param('classId', ID) classId: number,
  ): Promise<CatalogClassDTO> {
    return this.classes.setRetired(me, classId, true);
  }

  @Post(':classId/restore')
  @HttpCode(200)
  @CatalogPermission('edit')
  @ApiErrorCodes(CATALOG_NOT_FOUND.class)
  restore(
    @CurrentUser() me: AuthUser,
    @Param('classId', ID) classId: number,
  ): Promise<CatalogClassDTO> {
    return this.classes.setRetired(me, classId, false);
  }
}
