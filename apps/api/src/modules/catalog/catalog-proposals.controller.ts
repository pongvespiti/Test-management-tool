import { Body, Controller, Get, HttpCode, Param, Post, Query } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import {
  approveCatalogProposalSchema,
  CATALOG_ERRORS,
  catalogProposalQuerySchema,
  createCatalogProposalSchema,
  listCatalogProposalsQuerySchema,
  rejectCatalogProposalSchema,
  withdrawCatalogProposalSchema,
  type ApproveCatalogProposalInput,
  type CatalogProposalCountDTO,
  type CatalogProposalDetailDTO,
  type CatalogProposalDTO,
  type CatalogProposalListDTO,
  type CatalogProposalQuery,
  type CreateCatalogProposalInput,
  type ListCatalogProposalsQuery,
  type RejectCatalogProposalInput,
  type WithdrawCatalogProposalInput,
} from '@tmt/shared';
import { ApiErrorCodes, CatalogPermission } from '../../common/decorators/auth.decorators.js';
import { CurrentUser } from '../../common/decorators/request.decorators.js';
import { ID } from '../../common/http/params.js';
import type { AuthUser } from '../../common/types/auth.js';
import { CatalogProposalDecisionsService } from './catalog-proposal-decisions.service.js';
import { CatalogProposalsService } from './catalog-proposals.service.js';
import { CATALOG_NOT_FOUND } from './catalog.errors.js';

/** Requests to change the SW/EEPROM IDs of a class. What a person may not see is left out. */
@ApiTags('Product catalog')
@Controller('catalog/proposals')
export class CatalogProposalsController {
  constructor(
    private readonly proposals: CatalogProposalsService,
    private readonly decisions: CatalogProposalDecisionsService,
  ) {}

  @Get()
  @CatalogPermission('read')
  list(
    @CurrentUser() me: AuthUser,
    @Query({ schema: listCatalogProposalsQuerySchema }) q: ListCatalogProposalsQuery,
  ): Promise<CatalogProposalListDTO> {
    return this.proposals.list(me, q);
  }

  // Before `:proposalId`, which would take "count" as an id.
  @Get('count')
  @CatalogPermission('edit')
  count(): Promise<CatalogProposalCountDTO> {
    return this.proposals.count();
  }

  @Get(':proposalId')
  @CatalogPermission('read')
  @ApiErrorCodes(CATALOG_ERRORS.proposalNotFound)
  get(
    @CurrentUser() me: AuthUser,
    @Param('proposalId', ID) proposalId: number,
    @Query({ schema: catalogProposalQuerySchema }) q: CatalogProposalQuery,
  ): Promise<CatalogProposalDetailDTO> {
    return this.proposals.get(me, proposalId, q);
  }

  @Post()
  @CatalogPermission('propose')
  @ApiErrorCodes(
    CATALOG_NOT_FOUND.class,
    'RUN_NOT_FOUND',
    CATALOG_ERRORS.classRetired,
    CATALOG_ERRORS.changed,
    CATALOG_ERRORS.setKnown,
    CATALOG_ERRORS.nothingToCorrect,
    CATALOG_ERRORS.noSet,
    CATALOG_ERRORS.proposalWaiting,
  )
  create(
    @CurrentUser() me: AuthUser,
    @Body({ schema: createCatalogProposalSchema }) body: CreateCatalogProposalInput,
  ): Promise<CatalogProposalDTO> {
    return this.proposals.create(me, body);
  }

  @Post(':proposalId/withdraw')
  @HttpCode(200)
  @CatalogPermission('propose')
  @ApiErrorCodes(
    CATALOG_ERRORS.proposalNotFound,
    CATALOG_ERRORS.changed,
    CATALOG_ERRORS.proposalShared,
  )
  withdraw(
    @CurrentUser() me: AuthUser,
    @Param('proposalId', ID) proposalId: number,
    @Body({ schema: withdrawCatalogProposalSchema }) body: WithdrawCatalogProposalInput,
  ): Promise<CatalogProposalDTO> {
    return this.proposals.withdraw(me, proposalId, body);
  }

  @Post(':proposalId/approve')
  @HttpCode(200)
  @CatalogPermission('edit')
  @ApiErrorCodes(
    CATALOG_ERRORS.proposalNotFound,
    CATALOG_NOT_FOUND.set,
    CATALOG_ERRORS.changed,
    CATALOG_ERRORS.reasonRequired,
    CATALOG_ERRORS.noSet,
    CATALOG_ERRORS.classRetired,
    CATALOG_ERRORS.startRequired,
    CATALOG_ERRORS.periodOverlap,
  )
  approve(
    @CurrentUser() me: AuthUser,
    @Param('proposalId', ID) proposalId: number,
    @Body({ schema: approveCatalogProposalSchema }) body: ApproveCatalogProposalInput,
  ): Promise<CatalogProposalDTO> {
    return this.decisions.approve(me, proposalId, body);
  }

  @Post(':proposalId/reject')
  @HttpCode(200)
  @CatalogPermission('edit')
  @ApiErrorCodes(CATALOG_ERRORS.proposalNotFound, CATALOG_ERRORS.changed)
  reject(
    @CurrentUser() me: AuthUser,
    @Param('proposalId', ID) proposalId: number,
    @Body({ schema: rejectCatalogProposalSchema }) body: RejectCatalogProposalInput,
  ): Promise<CatalogProposalDTO> {
    return this.decisions.reject(me, proposalId, body);
  }
}
