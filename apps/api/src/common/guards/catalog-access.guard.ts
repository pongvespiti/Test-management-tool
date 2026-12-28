import { type CanActivate, type ExecutionContext, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { catalogRights, type CatalogRights } from '@tmt/shared';
import type { Request } from 'express';
import { PrismaService } from '../../prisma/prisma.service.js';
import { CATALOG_PERMISSION } from '../decorators/metadata-keys.js';
import { forbidden, unauthorized } from '../errors/app.exception.js';
import { loadUserRoles } from '../users/user-roles.js';

const REFUSED: Record<keyof CatalogRights, string> = {
  read: 'Technician accounts cannot open the product catalog',
  edit: 'Only administrators and the leads and managers of a project can change the product catalog',
  propose:
    'Only administrators and the leads, managers and testers of a project can ask for a change of model data',
  editServerFeatures:
    'Only administrators, the server team and the leads and managers of a project can change server features',
};

/** Checks the caller's rights in the product catalog; see `@CatalogPermission`. */
@Injectable()
export class CatalogAccessGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly prisma: PrismaService,
  ) {}

  async canActivate(ctx: ExecutionContext): Promise<boolean> {
    const right = this.reflector.getAllAndOverride<keyof CatalogRights | undefined>(
      CATALOG_PERMISSION,
      [ctx.getHandler(), ctx.getClass()],
    );
    if (!right) return true;
    const user = ctx.switchToHttp().getRequest<Request>().authUser;
    if (!user) throw unauthorized();
    const roles = await loadUserRoles(this.prisma.db, user.id);
    if (!catalogRights({ ...user, roles })[right]) throw forbidden(REFUSED[right]);
    return true;
  }
}
