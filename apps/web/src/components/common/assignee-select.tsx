'use client';

import type { DefectTeamDTO, UserRef } from '@tmt/shared';
import { assigneeGroups, type AssigneeChoice } from '@/features/defects/assignee-groups';
import { useT } from '@/lib/i18n';
import { useMembers } from '@/services/projects';
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';

const NONE = '__none__';

/**
 * Picks who works on a defect: the people of the chosen team first (lead on top), then the other
 * people of the project who work on defects; or nobody.
 */
export function AssigneeSelect({
  projectId,
  team,
  value,
  keep = null,
  onChange,
  id,
  ...aria
}: {
  projectId: number;
  /** The fixing team chosen for the defect (its people are listed first). */
  team: DefectTeamDTO | null;
  value: number | null;
  /** The current assignee, listed even when his role no longer works on defects. */
  keep?: UserRef | null;
  onChange: (userId: number | null) => void;
  id?: string;
  'aria-label'?: string;
  'aria-describedby'?: string;
}) {
  const t = useT();
  const members = useMembers(projectId);
  const { teamPeople, others } = assigneeGroups(members.data ?? [], team, keep);
  const item = (c: AssigneeChoice) => (
    <SelectItem key={c.user.id} value={String(c.user.id)}>
      {c.user.displayName}
      {c.teamLead ? ` (${t('Team lead')})` : ''}
    </SelectItem>
  );
  return (
    <Select
      value={value === null ? NONE : String(value)}
      onValueChange={(v) => onChange(v === NONE ? null : Number(v))}
      disabled={members.isPending}
    >
      <SelectTrigger id={id} className="w-full" {...aria}>
        <SelectValue placeholder={t('Unassigned')} />
      </SelectTrigger>
      <SelectContent>
        {team && teamPeople.length > 0 && (
          <SelectGroup>
            <SelectLabel>{t('Team {name}', { name: team.name })}</SelectLabel>
            {teamPeople.map(item)}
          </SelectGroup>
        )}
        <SelectGroup>
          {team && teamPeople.length > 0 && <SelectLabel>{t('Others in the project')}</SelectLabel>}
          {others.map(item)}
        </SelectGroup>
        <SelectItem value={NONE}>{t('Unassigned')}</SelectItem>
      </SelectContent>
    </Select>
  );
}
