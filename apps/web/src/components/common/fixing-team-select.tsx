'use client';

import type { DefectTeamDTO } from '@tmt/shared';
import { useT } from '@/lib/i18n';
import { useDefectTeams } from '@/services/defect-teams';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';

const NONE = '__none__';

/** Picks the team a defect is sent to (or no team). The team is passed on with the choice. */
export function FixingTeamSelect({
  projectId,
  value,
  onChange,
  id,
  ...aria
}: {
  projectId: number;
  value: number | null;
  onChange: (team: DefectTeamDTO | null) => void;
  id?: string;
  'aria-label'?: string;
  'aria-describedby'?: string;
}) {
  const t = useT();
  const teams = useDefectTeams(projectId);
  const list = teams.data ?? [];
  return (
    <Select
      value={value === null ? NONE : String(value)}
      onValueChange={(v) =>
        onChange(v === NONE ? null : (list.find((x) => String(x.id) === v) ?? null))
      }
      disabled={teams.isPending}
    >
      <SelectTrigger id={id} className="w-full" {...aria}>
        <SelectValue placeholder={t('No team')} />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value={NONE}>{t('No team')}</SelectItem>
        {list.map((team) => (
          <SelectItem key={team.id} value={String(team.id)}>
            {team.name}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
