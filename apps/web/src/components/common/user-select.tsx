'use client';

import type { ProjectRole } from '@tmt/shared';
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
}) {
  const t = useT();
  const members = useMembers(projectId);
  const options = (members.data ?? [])
    .filter((m) => !roles || roles.includes(m.role))
    .map((m) => ({ value: String(m.user.id), label: `${m.user.displayName} (${m.user.username})` }))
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
