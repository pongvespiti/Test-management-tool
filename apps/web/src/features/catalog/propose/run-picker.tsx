'use client';

import { can } from '@tmt/shared';
import { useState } from 'react';
import { ComboboxSelect, type ComboOption } from '@/components/common/combobox-select';
import { ErrorAlert } from '@/components/common/error-alert';
import { FieldLabel } from '@/components/common/field-label';
import { MonoId } from '@/components/common/mono-id';
import { FormControl, FormField, FormItem, FormMessage } from '@/components/ui/form';
import { Label } from '@/components/ui/label';
import { useDebouncedValue } from '@/hooks/use-debounce';
import { formatDate } from '@/lib/format';
import { useT } from '@/lib/i18n';
import { useOptions } from '@/services/options';
import { useProjects } from '@/services/projects';
import { useProjectRuns } from '@/services/runs';
import type { ChosenRun, ProposeFormValues } from './propose-model';

/** "RUN-9 Dec 10, 2026" with the document number of its plan. */
function RunLine({ run }: { run: ChosenRun }) {
  const t = useT();
  return (
    <span className="flex min-w-0 items-baseline gap-2 text-sm">
      <MonoId className="font-semibold">{run.code}</MonoId>
      <span className="flex-none text-muted-foreground">
        {run.testedDate ? formatDate(run.testedDate) : t('no test date')}
      </span>
      <span className="truncate text-[13px] text-muted-foreground">{run.planDocNo}</span>
    </span>
  );
}

const runOption = (run: ChosenRun): ComboOption => ({
  value: String(run.id),
  label: run.code,
  content: <RunLine run={run} />,
});

/** The run from whose page the request is made. */
export function ReadInRun({ run }: { run: ChosenRun }) {
  const t = useT();
  return (
    <div className="flex flex-col gap-1.5">
      <span className="text-sm font-medium">{t('Read in run')}</span>
      <RunLine run={run} />
    </div>
  );
}

/**
 * The run the IDs were read in, of a project where the person records results. With more than one
 * such project it is asked first, because runs are listed per project.
 */
export function RunPicker({ disabled }: { disabled: boolean }) {
  const t = useT();
  const projects = useProjects();
  const own = (projects.data ?? []).filter((p) => !p.isArchived && can(p.myRole, 'execute'));
  const [chosen, setChosen] = useState<number | null>(null);
  const projectId = own.length === 1 ? own[0]!.id : chosen;
  const [text, setText] = useState('');
  const q = useDebouncedValue(text.trim());
  const pageSize = useOptions().data?.paging.listDefaultPageSize;
  const runs = useProjectRuns(
    projectId ?? 0,
    { q: q || undefined, page: 1, pageSize, order: 'newest' },
    { enabled: projectId !== null && pageSize !== undefined },
  );
  // Only of this project and this search: the runs of the last one stay until the next are there.
  const found = projectId === null || runs.isPlaceholderData ? [] : (runs.data?.items ?? []);
  const loading = runs.isFetching && found.length === 0;

  return (
    <FormField<ProposeFormValues, 'run'>
      name="run"
      render={({ field }) => (
        <>
          {own.length > 1 && (
            <div className="flex flex-col gap-2">
              <Label id="propose-project">{t('Project')}</Label>
              <ComboboxSelect
                aria-label={t('Project of the run')}
                disabled={disabled}
                placeholder={t('Choose a project')}
                searchPlaceholder={t('Search projects…')}
                emptyText={t('Nothing found')}
                options={own.map((p) => ({ value: String(p.id), label: `${p.key} ${p.name}` }))}
                value={projectId === null ? null : String(projectId)}
                onChange={(value) => {
                  setChosen(value === null ? null : Number(value));
                  setText('');
                  field.onChange(null);
                }}
              />
            </div>
          )}
          <FormItem>
            <FieldLabel label="Read in run" required />
            <FormControl>
              <ComboboxSelect
                aria-required
                disabled={disabled || projectId === null}
                placeholder={
                  projectId === null && own.length > 1
                    ? t('Choose the project first')
                    : t('Choose the run')
                }
                searchPlaceholder={t('Search runs…')}
                emptyText={loading ? t('Loading…') : t('No run found')}
                onSearch={setText}
                options={found.map((run) => runOption(run))}
                selectedOption={field.value && runOption(field.value)}
                value={field.value && String(field.value.id)}
                onChange={(value) => {
                  const run = found.find((r) => String(r.id) === value);
                  if (run) field.onChange(run);
                }}
              />
            </FormControl>
            <FormMessage />
          </FormItem>
          <ErrorAlert
            title={t('Could not load the runs')}
            error={projects.error ?? runs.error}
            onRetry={() => void (projects.error ? projects : runs).refetch()}
          />
        </>
      )}
    />
  );
}
