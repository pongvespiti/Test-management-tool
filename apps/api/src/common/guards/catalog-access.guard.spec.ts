import { beforeEach, describe, expect, it } from '@jest/globals';
import { Reflector } from '@nestjs/core';
import type { ProjectRole } from '@tmt/shared';
import { authUser } from '../../../test/unit/fixtures.js';
import { fakeRequest, httpContext } from '../../../test/unit/http-context.js';
import { createPrismaMock, type PrismaMock } from '../../../test/unit/prisma-mock.js';
import { CatalogPermission } from '../decorators/auth.decorators.js';
import type { AuthUser } from '../types/auth.js';
import { CatalogAccessGuard } from './catalog-access.guard.js';

class TestController {
  @CatalogPermission('read')
  read() {}

  @CatalogPermission('edit')
  edit() {}

  @CatalogPermission('editServerFeatures')
  editServer() {}

  unguarded() {}
}

describe('CatalogAccessGuard', () => {
  let mock: PrismaMock;
  let guard: CatalogAccessGuard;

  const activate = (name: keyof TestController, user?: AuthUser) =>
    guard.canActivate(
      httpContext(
        fakeRequest({ authUser: user }),
        undefined,
        TestController.prototype[name],
        TestController,
      ),
    );
  const roles = (...list: ProjectRole[]) =>
    mock.db.projectMember.findMany.mockResolvedValue(list.map((role) => ({ role })) as never);

  beforeEach(() => {
    mock = createPrismaMock();
    guard = new CatalogAccessGuard(new Reflector(), mock.prisma);
  });

  it('does nothing on routes without @CatalogPermission', async () => {
    await expect(activate('unguarded')).resolves.toBe(true);
    expect(mock.db.projectMember.findMany).not.toHaveBeenCalled();
  });

  it('requires an authenticated user', async () => {
    await expect(activate('read')).rejects.toMatchObject({ code: 'UNAUTHENTICATED' });
  });

  it('lets an account without a project read, not edit', async () => {
    await expect(activate('read', authUser())).resolves.toBe(true);
    await expect(activate('edit', authUser())).rejects.toMatchObject({
      status: 403,
      code: 'FORBIDDEN',
    });
  });

  it.each<ProjectRole>(['lead', 'manager'])('lets a %s of one project edit', async (role) => {
    roles('viewer', role);
    await expect(activate('edit', authUser())).resolves.toBe(true);
  });

  it.each<ProjectRole>(['tester', 'developer', 'viewer'])('refuses edits of a %s', async (role) => {
    roles(role);
    await expect(activate('read', authUser())).resolves.toBe(true);
    await expect(activate('edit', authUser())).rejects.toMatchObject({ code: 'FORBIDDEN' });
  });

  it('lets administrators edit without a project', async () => {
    await expect(activate('edit', authUser({ isAdmin: true }))).resolves.toBe(true);
  });

  it.each<ProjectRole>(['lead', 'manager'])('lets a %s edit server features', async (role) => {
    roles(role);
    await expect(activate('editServer', authUser())).resolves.toBe(true);
  });

  it('lets the server team edit server features and nothing else', async () => {
    const member = authUser({ isServerTeam: true });
    await expect(activate('read', member)).resolves.toBe(true);
    await expect(activate('editServer', member)).resolves.toBe(true);
    await expect(activate('edit', member)).rejects.toMatchObject({ code: 'FORBIDDEN' });
    await expect(activate('editServer', authUser())).rejects.toMatchObject({
      code: 'FORBIDDEN',
      message: expect.stringContaining('server team'),
    });
  });

  it('refuses technicians, whatever their roles', async () => {
    roles('lead');
    const technician = authUser({ isTechnician: true });
    await expect(activate('read', technician)).rejects.toMatchObject({ code: 'FORBIDDEN' });
    await expect(activate('edit', technician)).rejects.toMatchObject({ code: 'FORBIDDEN' });
  });
});
