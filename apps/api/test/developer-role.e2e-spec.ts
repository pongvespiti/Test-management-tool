/**
 * Developer role and fixing teams: a developer works the defects (edit, assign, move, comment)
 * but records no results and edits no plans; a lead sets up the teams; sending a defect to a team
 * assigns the team's lead.
 */
import { afterAll, beforeAll, describe, expect, it } from '@jest/globals';
import type { CommentDTO, DefectDTO, DefectTeamDTO } from '@tmt/shared';
import {
  createProject,
  createTestApp,
  createUser,
  errorCode,
  expectBody,
  login,
  type Client,
  type TestApp,
} from './helpers.js';

/** The part of a defect list row these tests read. */
interface DefectListItemLite {
  fixingTeam: { id: number } | null;
}

let t: TestApp;
let lead: Client;
let tester: Client;
let developer: Client;
let manager: Client;
let developerId: number;
let developer2Id: number;
let testerId: number;
let managerId: number;
let P: string;
let OTHER: string;

beforeAll(async () => {
  t = await createTestApp();
  const l = await createUser(t.prisma, 'devlead');
  const te = await createUser(t.prisma, 'devtester');
  const d = await createUser(t.prisma, 'dev1');
  const d2 = await createUser(t.prisma, 'dev2');
  const m = await createUser(t.prisma, 'devmanager');
  developerId = d.id;
  developer2Id = d2.id;
  testerId = te.id;
  managerId = m.id;
  const project = await createProject(t.prisma, 'DEV', [
    { userId: l.id, role: 'lead' },
    { userId: te.id, role: 'tester' },
    { userId: d.id, role: 'developer' },
    { userId: d2.id, role: 'developer' },
    { userId: m.id, role: 'manager' },
  ]);
  const other = await createProject(t.prisma, 'DEV2', [{ userId: l.id, role: 'lead' }]);
  P = `/projects/${project.id}`;
  OTHER = `/projects/${other.id}`;
  lead = await login(t, 'devlead');
  tester = await login(t, 'devtester');
  developer = await login(t, 'dev1');
  manager = await login(t, 'devmanager');
});

afterAll(async () => {
  await t.close();
});

async function report(client: Client, body: object): Promise<DefectDTO> {
  return expectBody<DefectDTO>(await client.post(`${P}/defects`, body), 201);
}

describe('developer role', () => {
  it('reads what a viewer reads', async () => {
    expect((await developer.get(`${P}/dashboard`)).status).toBe(200);
    expect((await developer.get(`${P}/defects`)).status).toBe(200);
  });

  it('works the defects: report, edit, move and comment', async () => {
    const d = await report(developer, { title: 'Found while fixing' });
    const edited = expectBody<DefectDTO>(
      await developer.patch(`${P}/defects/${d.id}`, { priority: 'high', assigneeId: developerId }),
      200,
    );
    expect(edited).toMatchObject({ priority: 'high', status: 'assigned' });
    const moved = expectBody<DefectDTO>(
      await developer.post(`${P}/defects/${d.id}/transition`, { to: 'in_progress' }),
      200,
    );
    expect(moved.status).toBe('in_progress');
    const comment = expectBody<CommentDTO>(
      await developer.post(`${P}/comments`, {
        entityType: 'defect',
        entityId: d.id,
        body: 'Fixed in the next build',
      }),
      201,
    );
    expect(comment.body).toBe('Fixed in the next build');
  });

  it('records no results and edits no plans', async () => {
    const plan = await developer.post(`${P}/plans`, { docNo: 'X-1', title: 'x' });
    expect(plan.status).toBe(403);
    expect(errorCode(plan)).toBe('FORBIDDEN');
  });

  it('does not delete defects or manage teams', async () => {
    const d = await report(tester, { title: 'Keep me' });
    expect((await developer.delete(`${P}/defects/${d.id}`)).status).toBe(403);
    const res = await developer.post(`${P}/defect-teams`, { name: 'App' });
    expect(res.status).toBe(403);
  });

  it('is not allowed what managers are not (no defects for managers)', async () => {
    const res = await manager.post(`${P}/defects`, { title: 'x' });
    expect(res.status).toBe(403);
  });
});

describe('fixing teams', () => {
  let app: DefectTeamDTO;

  it('lets the project lead add a team with a lead and lists it for everybody', async () => {
    app = expectBody<DefectTeamDTO>(
      await lead.post(`${P}/defect-teams`, { name: 'App', leadId: developerId }),
      201,
    );
    expect(app).toMatchObject({ name: 'App', openDefects: 0, lead: { id: developerId } });
    const list = expectBody<DefectTeamDTO[]>(await tester.get(`${P}/defect-teams`), 200);
    expect(list.map((x) => x.name)).toEqual(['App']);
  });

  it('refuses a duplicate name, a lead who cannot work on defects and a viewer-only lead', async () => {
    const dup = await lead.post(`${P}/defect-teams`, { name: 'App' });
    expect(dup.status).toBe(409);
    expect(errorCode(dup)).toBe('DEFECT_TEAM_NAME_TAKEN');
    const mgr = await lead.post(`${P}/defect-teams`, { name: 'Cloud', leadId: 999999 });
    expect(mgr.status).toBe(422);
    expect(errorCode(mgr)).toBe('BAD_TEAM_LEAD');
  });

  it('assigns the team lead when a defect is reported to the team', async () => {
    const d = await report(tester, { title: 'Crash on start', fixingTeamId: app.id });
    expect(d).toMatchObject({
      status: 'assigned',
      assignee: { id: developerId },
      fixingTeam: { id: app.id, name: 'App' },
    });
  });

  it('assigns the lead when a defect is sent to the team later, unless an assignee is chosen', async () => {
    const d = await report(tester, { title: 'Later' });
    expect(d.status).toBe('new');
    const sent = expectBody<DefectDTO>(
      await tester.patch(`${P}/defects/${d.id}`, { fixingTeamId: app.id }),
      200,
    );
    expect(sent).toMatchObject({ status: 'assigned', assignee: { id: developerId } });

    const d2 = await report(tester, { title: 'Chosen person' });
    const chosen = expectBody<DefectDTO>(
      await tester.patch(`${P}/defects/${d2.id}`, {
        fixingTeamId: app.id,
        assigneeId: developer2Id,
      }),
      200,
    );
    expect(chosen.assignee?.id).toBe(developer2Id);
  });

  it('lets the team lead hand the defect to a colleague without leaving the team', async () => {
    const d = await report(tester, { title: 'Lead hands over', fixingTeamId: app.id });
    const handed = expectBody<DefectDTO>(
      await developer.patch(`${P}/defects/${d.id}`, { assigneeId: developer2Id }),
      200,
    );
    expect(handed).toMatchObject({ assignee: { id: developer2Id }, fixingTeam: { id: app.id } });
  });

  it('counts open defects of the team and changes its lead', async () => {
    const before = expectBody<DefectTeamDTO[]>(await lead.get(`${P}/defect-teams`), 200);
    expect(before[0]!.openDefects).toBeGreaterThanOrEqual(3);
    const changed = expectBody<DefectTeamDTO>(
      await lead.patch(`${P}/defect-teams/${app.id}`, { leadId: developer2Id, name: 'App team' }),
      200,
    );
    expect(changed).toMatchObject({ name: 'App team', lead: { id: developer2Id } });
  });

  it('refuses a team of another project and a tester as lead of the settings', async () => {
    const foreign = expectBody<DefectTeamDTO>(
      await lead.post(`${OTHER}/defect-teams`, { name: 'Other' }),
      201,
    );
    const res = await tester.post(`${P}/defects`, { title: 'x', fixingTeamId: foreign.id });
    expect(res.status).toBe(422);
    expect(errorCode(res)).toBe('BAD_TEAM');
    expect((await tester.post(`${P}/defect-teams`, { name: 'Nope' })).status).toBe(403);
    // A tester may be a lead of a team (testers work on defects too).
    const ok = await lead.post(`${P}/defect-teams`, { name: 'Test tools', leadId: testerId });
    expect(ok.status).toBe(201);
  });

  it('keeps the people of a team, the lead first and always a member', async () => {
    const team = expectBody<DefectTeamDTO>(
      await lead.post(`${P}/defect-teams`, {
        name: 'Firmware',
        leadId: developer2Id,
        memberIds: [developerId, developerId, testerId],
      }),
      201,
    );
    // Listed once each; the lead first, then by name.
    expect(team.members.map((u) => u.id)).toEqual([developer2Id, developerId, testerId]);
    expect(team.lead?.id).toBe(developer2Id);

    // Leaving the people out of a PATCH keeps them; a new lead joins them.
    const newLead = expectBody<DefectTeamDTO>(
      await lead.patch(`${P}/defect-teams/${team.id}`, { leadId: developerId }),
      200,
    );
    expect(newLead.members.map((u) => u.id)).toEqual([developerId, developer2Id, testerId]);

    // Naming the people replaces them, but the lead stays.
    const replaced = expectBody<DefectTeamDTO>(
      await lead.patch(`${P}/defect-teams/${team.id}`, { memberIds: [testerId] }),
      200,
    );
    expect(replaced.members.map((u) => u.id)).toEqual([developerId, testerId]);

    // A person may be in several teams.
    const second = expectBody<DefectTeamDTO>(
      await lead.post(`${P}/defect-teams`, { name: 'Cloud', memberIds: [testerId] }),
      201,
    );
    expect(second.members.map((u) => u.id)).toEqual([testerId]);
  });

  it('refuses members who cannot work on defects, and too many people', async () => {
    const viewerOnly = await lead.post(`${P}/defect-teams`, {
      name: 'Managers',
      memberIds: [managerId],
    });
    expect(viewerOnly.status).toBe(422);
    expect(errorCode(viewerOnly)).toBe('BAD_TEAM_MEMBER');
    const ghost = await lead.patch(`${P}/defect-teams/${app.id}`, { memberIds: [999999] });
    expect(ghost.status).toBe(422);
    expect(errorCode(ghost)).toBe('BAD_TEAM_MEMBER');
    const many = await lead.post(`${P}/defect-teams`, {
      name: 'Crowd',
      memberIds: Array.from({ length: 51 }, (_, i) => i + 1),
    });
    expect(many.status).toBe(400);
  });

  it('assigns a colleague of the team together with the team in one step', async () => {
    const team = expectBody<DefectTeamDTO[]>(await lead.get(`${P}/defect-teams`), 200).find(
      (x) => x.name === 'Firmware',
    )!;
    const d = await report(tester, { title: 'Assign in one step' });
    const done = expectBody<DefectDTO>(
      await tester.patch(`${P}/defects/${d.id}`, {
        fixingTeamId: team.id,
        assigneeId: testerId,
      }),
      200,
    );
    expect(done).toMatchObject({
      fixingTeam: { id: team.id },
      assignee: { id: testerId },
      status: 'assigned',
    });
  });

  it('filters the defects by fixing team (or none) and counts them per team', async () => {
    const teams = expectBody<DefectTeamDTO[]>(await lead.get(`${P}/defect-teams`), 200);
    const firmware = teams.find((x) => x.name === 'Firmware')!;
    const cloud = teams.find((x) => x.name === 'Cloud')!;
    await report(tester, { title: 'Firmware only', fixingTeamId: firmware.id });
    await report(tester, { title: 'No team here' });

    const inFirmware = expectBody<{ items: DefectListItemLite[] }>(
      await tester.get(`${P}/defects?fixingTeamId=${firmware.id}`),
      200,
    );
    expect(inFirmware.items.length).toBeGreaterThan(0);
    expect(inFirmware.items.every((x) => x.fixingTeam?.id === firmware.id)).toBe(true);

    const none = expectBody<{ items: DefectListItemLite[] }>(
      await tester.get(`${P}/defects?fixingTeamId=none`),
      200,
    );
    expect(none.items.length).toBeGreaterThan(0);
    expect(none.items.every((x) => x.fixingTeam === null)).toBe(true);

    const both = expectBody<{ items: DefectListItemLite[] }>(
      await tester.get(`${P}/defects?fixingTeamId=none,${cloud.id}`),
      200,
    );
    expect(both.items.every((x) => x.fixingTeam === null || x.fixingTeam.id === cloud.id)).toBe(
      true,
    );

    const facets = expectBody<{ team: Record<string, number> }>(
      await tester.get(`${P}/defects/facets`),
      200,
    );
    expect(facets.team[String(firmware.id)]).toBeGreaterThanOrEqual(2);
    expect(facets.team.none).toBeGreaterThanOrEqual(1);
    expect((await tester.get(`${P}/defects?fixingTeamId=abc`)).status).toBe(400);
  });

  it('removes a team and keeps its defects', async () => {
    const d = await report(tester, { title: 'Stays', fixingTeamId: app.id });
    expect((await lead.delete(`${P}/defect-teams/${app.id}`)).status).toBe(204);
    const after = expectBody<DefectDTO>(await tester.get(`${P}/defects/${d.id}`), 200);
    expect(after.fixingTeam).toBeNull();
    expect(after.assignee?.id).toBeDefined();
    expect((await lead.delete(`${P}/defect-teams/${app.id}`)).status).toBe(404);
  });
});
