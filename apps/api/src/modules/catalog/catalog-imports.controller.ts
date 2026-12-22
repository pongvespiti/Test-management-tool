import { Body, Controller, Get, HttpCode, Param, Post, UploadedFile } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import {
  CATALOG_ERRORS,
  catalogImportConfirmSchema,
  catalogImportPreviewSchema,
  type CatalogImportConfirmInput,
  type CatalogImportDetailDTO,
  type CatalogImportDTO,
  type CatalogImportPreviewDTO,
  type CatalogImportPreviewInput,
} from '@tmt/shared';
import { ApiErrorCodes, CatalogPermission } from '../../common/decorators/auth.decorators.js';
import { CurrentUser } from '../../common/decorators/request.decorators.js';
import { ID } from '../../common/http/params.js';
import type { AuthUser } from '../../common/types/auth.js';
import { FileUpload } from '../storage/upload.decorator.js';
import type { MultipartFile } from '../storage/upload.service.js';
import { CatalogImportsService } from './catalog-imports.service.js';
import { CATALOG_NOT_FOUND } from './catalog.errors.js';

const DECISIONS = {
  type: 'string',
  description: 'The answers so far as JSON text (`CatalogImportDecisions`)',
} as const;
const FINGERPRINT = { type: 'string', description: 'The one of the preview' } as const;

const FILE_ERRORS = [
  'FILE_REQUIRED',
  'EMPTY_FILE',
  'FILE_TOO_LARGE',
  'UNSUPPORTED_FILE_TYPE',
  'CORRUPT_FILE',
  CATALOG_ERRORS.importNoModels,
  CATALOG_ERRORS.importEmpty,
];

/** The Excel import of AC models. The server keeps no file: every step sends it. */
@ApiTags('Product catalog')
@Controller('catalog/imports')
export class CatalogImportsController {
  constructor(private readonly imports: CatalogImportsService) {}

  @Post('preview')
  @HttpCode(200)
  @CatalogPermission('edit')
  @FileUpload({ decisions: DECISIONS })
  @ApiErrorCodes(...FILE_ERRORS)
  preview(
    @UploadedFile() file: MultipartFile | undefined,
    @Body({ schema: catalogImportPreviewSchema }) body: CatalogImportPreviewInput,
  ): Promise<CatalogImportPreviewDTO> {
    return this.imports.preview(file, body.decisions);
  }

  @Post()
  @CatalogPermission('edit')
  @FileUpload({ decisions: DECISIONS, fingerprint: FINGERPRINT })
  @ApiErrorCodes(...FILE_ERRORS, CATALOG_ERRORS.importChanged, CATALOG_ERRORS.importDecisions)
  confirm(
    @CurrentUser() me: AuthUser,
    @UploadedFile() file: MultipartFile | undefined,
    @Body({ schema: catalogImportConfirmSchema }) body: CatalogImportConfirmInput,
  ): Promise<CatalogImportDetailDTO> {
    return this.imports.confirm(me, file, body);
  }

  @Get()
  @CatalogPermission('read')
  list(): Promise<CatalogImportDTO[]> {
    return this.imports.list();
  }

  @Get(':importId')
  @CatalogPermission('read')
  @ApiErrorCodes(CATALOG_NOT_FOUND.import)
  get(@Param('importId', ID) importId: number): Promise<CatalogImportDetailDTO> {
    return this.imports.get(importId);
  }
}
