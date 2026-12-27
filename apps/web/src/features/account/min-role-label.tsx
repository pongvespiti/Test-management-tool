import type { ProjectRole } from '@tmt/shared';
import { RoleBadge } from '@/components/common/badges';
import { StatusPill } from '@/components/common/status-pill';
import { useT, type TFunction } from '@/lib/i18n';
import { ROLE_LABELS } from '@/lib/labels';
import { GRAY } from '@/lib/status';

/** By `x-min-role`; `manager` alone = only the managers (other sets name all roles). */
const titles = (t: TFunction): Record<string, string> => ({
  public: t('No sign-in needed'),
  user: t('Any signed-in user'),
  admin: t('System administrators only'),
  viewer: t('Minimum project role: viewer'),
  manager: t('Project role: manager'),
  tester: t('Minimum project role: tester'),
  lead: t('Minimum project role: lead (administrators act as lead)'),
});

const hints = (t: TFunction): Record<string, string> => ({
  public: t('no sign-in needed'),
  user: t('any signed-in user, no project role needed'),
  admin: t('system administrators only'),
  viewer: t('any project member'),
  manager: t('managers of the project'),
  tester: t('testers and leads of the project'),
  lead: t('project leads (and administrators)'),
});

/** Who may call an operation, as `x-min-role` and `x-role-text` say. */
export interface CallerRole {
  minRole: string | null;
  roleText: string | null;
}

/** "Tester, Manager or Lead" where a fixed set of roles is let in; null for a lowest role. */
function roleSetText(roleText: string | null, t: TFunction): string | null {
  const roles = (roleText ?? '').split(/, | or /).map((r) => ROLE_LABELS[r as ProjectRole] ?? r);
  if (roles.length < 2) return null;
  return t('{roles} or {last}', { roles: roles.slice(0, -1).join(', '), last: roles.at(-1) });
}

/** Pill with who may call an operation. */
export function MinRoleLabel({ minRole: role, roleText }: CallerRole) {
  const t = useT();
  if (!role) return null;
  const set = roleSetText(roleText, t);
  const title = set
    ? t('Project role: {roles}', { roles: set })
    : (titles(t)[role] ?? `Minimum role: ${role}`);
  let pill;
  if (
    role === 'viewer' ||
    role === 'manager' ||
    role === 'developer' ||
    role === 'tester' ||
    role === 'lead' ||
    role === 'admin'
  )
    pill = <RoleBadge role={role} />;
  else if (role === 'public') pill = <StatusPill tone={GRAY}>{t('Public')}</StatusPill>;
  else if (role === 'user') pill = <StatusPill tone={GRAY}>{t('Any user')}</StatusPill>;
  else pill = <StatusPill tone={GRAY}>{role}</StatusPill>;
  return (
    <span title={title} className="inline-flex">
      {pill}
      <span className="sr-only">{title}</span>
    </span>
  );
}

/** Short plain-language note shown next to the role pill. */
export function minRoleHint({ minRole: role, roleText }: CallerRole, t: TFunction): string {
  if (!role) return t('not documented');
  const set = roleSetText(roleText, t);
  if (set) return t('{roles} of the project', { roles: set });
  return hints(t)[role] ?? `minimum role: ${role}`;
}
