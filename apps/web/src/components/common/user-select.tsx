'use client';

import type { ProjectRole, UserRef } from '@tmt/shared';
import { useT } from '@/lib/i18n';
import { useMembers } from '@/services/projects';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';

const NONE = '__none__';

/** Picks a member of the project (tester, assignee …). */
export function UserSelect({
  projectId,
  value,
  onChange,
  placeholder = 'Select a person',
  clearable = true,
  disabled,
  id,
  roles,
  current,
  people: given,
  ...aria
}: {
  projectId: number;
  value: number | null;
  onChange: (userId: number | null) => void;
  placeholder?: string;
  clearable?: boolean;
  disabled?: boolean;
  id?: string;
  /** Accessibility props forwarded to the trigger (label, field error). */
  'aria-label'?: string;
  'aria-describedby'?: string;
  'aria-invalid'?: boolean;
  /** Restrict to these roles (e.g. reviewers = leads). */
  roles?: readonly ProjectRole[];
  /** Whom `value` names: still shown when they are no longer a member (or have another role). */
  current?: UserRef | null;
  /** The only people to offer, when the server says who (instead of the project's members). */
  people?: readonly UserRef[];
}) {
  const t = useT();
  const members = useMembers(projectId);
  const people: UserRef[] = given
    ? [...given]
    : (members.data ?? []).filter((m) => !roles || roles.includes(m.role)).map((m) => m.user);
  if (current && current.id === value && !people.some((u) => u.id === value)) people.push(current);
  const options = people
    .map((u) => ({ value: String(u.id), label: `${u.displayName} (${u.username})` }))
    .toSorted((a, b) => a.label.localeCompare(b.label));
  return (
    <Select
      value={value === null ? (clearable ? NONE : '') : String(value)}
      onValueChange={(v) => onChange(v === NONE ? null : Number(v))}
      disabled={disabled || members.isPending}
    >
      <SelectTrigger id={id} className="w-full" {...aria}>
        <SelectValue placeholder={t(placeholder)} />
      </SelectTrigger>
      <SelectContent>
        {clearable && (
          <SelectItem value={NONE}>
            {placeholder === 'Select a person' ? t('Nobody') : placeholder}
          </SelectItem>
        )}
        {options.map((o) => (
          <SelectItem key={o.value} value={o.value}>
            {o.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
