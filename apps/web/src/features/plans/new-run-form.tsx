'use client';

import {
  CASE_PRIORITIES,
  totalOf,
  type CasePriority,
  type RunDTO,
  type RunUnitInput,
} from '@tmt/shared';
import { CASE_PRIORITY_LABELS, CASE_STATUS_LABELS } from '@/lib/labels';
import { useCallback, useEffect, useMemo, useRef, useState, type SyntheticEvent } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { MonoId } from '@/components/common/mono-id';
import { Checkbox } from '@/components/ui/checkbox';
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form';
import { Label } from '@/components/ui/label';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { ComboboxSelect } from '@/components/common/combobox-select';
import { errorAt, flatResolver } from '@/lib/form-errors';
import { LabeledDivider } from '@/components/common/list-controls';
import { useT, translateNow } from '@/lib/i18n';
import { ApiError } from '@/services/client';
import { useSectionTree, useSuites } from '@/services/library';
import { useOptions } from '@/services/options';
import { useInvalidateReports } from '@/services/reports';
import { useCreateRun } from '@/services/runs';
import { CaseSetField } from '@/features/case-sets/case-set-field';
import { NewRunUnit } from '@/features/runs/unit/new-run-unit';
import { RecordChangedNotice } from '@/features/runs/unit/record-changed-notice';
import { isRecordChanged } from '@/features/runs/unit/unit-errors';
import { EMPTY_UNIT, isRequest } from '@/features/runs/unit/unit-model';
import { useUnitForm } from '@/features/runs/unit/use-unit-form';
import { useTags } from '@/services/shared-steps';
import { pluralize } from '@/lib/format';
import { notifyError, notifySuccess } from '@/lib/notify';
import { useAuth } from '@/providers/auth-provider';
import { EnvEditor } from './env-editor';
import { mergeEnvTemplate } from './env-rows';
import {
  BuildField,
  DateField,
  FormAlert,
  FormButtons,
  TesterField,
  TextField,
} from './form-fields';
import { MultiSelect } from '@/components/common/multi-select';
import { nextFreeCode, sectionOptions, usedCodes } from './plan-utils';
import { handleRunError } from './run-forms';
import { useTesterChoices } from './use-tester-choices';
import { useCloseGuard, type CloseRef } from '@/hooks/use-close-guard';
import {
  newRunBody,
  newRunDefaults,
  validateNewRun,
  type NewRunValues,
  type SelectableStatus,
} from './run-form-model';

const resolver = flatResolver<NewRunValues>(validateNewRun);

interface Props {
  projectId: number;
  planId: number;
  /** Release of the plan: the build is chosen among its builds. */
  releaseId: number | null;
  /** Runs already in the plan (for a free run code). */
  existingRuns: RunDTO[];
  onDone: (run?: RunDTO) => void;
  /** Lets the dialog around the form ask before typed work goes. */
  closeRef?: CloseRef;
}

/** New run: suite, which cases (sections, priority, tags, review status), environment, tester. */
export function NewRunForm({
  projectId,
  planId,
  releaseId,
  existingRuns,
  onDone,
  closeRef,
}: Props) {
  const t = useT();
  const { user } = useAuth();
  const suites = useSuites(projectId);
  const { people } = useTesterChoices(projectId);
  const tags = useTags(projectId);
  const statusChoices = useOptions().data?.runCaseStatuses ?? [];
  const create = useCreateRun(projectId);
  const invalidateReports = useInvalidateReports(projectId);
  const [formError, setFormError] = useState<string | null>(null);
  const used = useMemo(() => usedCodes(existingRuns), [existingRuns]);
  const form = useForm<NewRunValues>({ defaultValues: newRunDefaults(), resolver });
  const { getValues, setValue } = form;
  const [suiteId, priorities, caseStatuses, environment, testedDate] = useWatch({
    control: form.control,
    name: ['suiteId', 'priorities', 'caseStatuses', 'environment', 'testedDate'],
  });

  const unit = useUnitForm({
    initial: EMPTY_UNIT,
    unit: null,
    test: { testedOn: testedDate, hasResults: false },
  });
  const sendsRequest = isRequest(unit.resolution);
  const [isUnitRefused, setUnitRefused] = useState(false);

  const suiteList = useMemo(() => suites.data ?? [], [suites.data]);
  const suite = suiteList.find((s) => String(s.id) === suiteId) ?? null;
  const tree = useSectionTree(projectId, suite?.id ?? null);
  const sections = useMemo(() => sectionOptions(tree.data?.sections ?? []), [tree.data]);
  const tagOptions = useMemo(
    () => (tags.data ?? []).map((tag) => ({ value: tag.tag, label: tag.tag, hint: tag.count })),
    [tags.data],
  );

  // A new suite: no section filter, its environment template, a free code with its prefix.
  const lastCodeSuggestion = useRef('');
  const chooseSuite = useCallback(
    (id: string | null) => {
      const next = suiteList.find((s) => String(s.id) === id) ?? null;
      setValue('suiteId', id, { shouldValidate: form.formState.isSubmitted });
      setValue('sectionIds', []);
      setValue('caseSetId', null);
      setValue('environment', mergeEnvTemplate(next?.envTemplate ?? [], getValues('environment')));
      const current = getValues('code');
      if (next && (current === '' || current === lastCodeSuggestion.current)) {
        const suggestion = nextFreeCode(`${next.prefix}_`, used);
        lastCodeSuggestion.current = suggestion;
        setValue('code', suggestion);
      }
    },
    [suiteList, setValue, getValues, used, form.formState.isSubmitted],
  );

  // Once, when the suites arrive: a project with a single suite needs no choice.
  const onlySuite = suiteList.length === 1 ? suiteList[0] : undefined;
  const preselected = useRef(false);
  useEffect(() => {
    if (preselected.current || !onlySuite) return;
    preselected.current = true;
    if (getValues('suiteId') === null) chooseSuite(String(onlySuite.id));
  }, [onlySuite, chooseSuite, getValues]);

  // Default tester = me, when I can execute in this project.
  const meCanExecute = people.some((u) => u.id === user?.id);
  const testerDefaulted = useRef(false);
  useEffect(() => {
    if (testerDefaulted.current || !meCanExecute || !user) return;
    testerDefaulted.current = true;
    // A default, not something typed: `setValue` leaves the form clean, so closing asks nothing.
    if (getValues('testerId') === null) setValue('testerId', user.id);
  }, [meCanExecute, user, getValues, setValue]);
  const requestClose = useCloseGuard({
    changed: form.formState.isDirty || unit.form.formState.isDirty,
    saving: create.isPending,
    onClose: () => onDone(),
    closeRef,
  });

  const createRun = async (values: NewRunValues, unitInput: RunUnitInput | null) => {
    setFormError(null);
    setUnitRefused(false);
    try {
      const run = await create.mutateAsync({
        planId,
        ...newRunBody(values),
        ...(unitInput && { unit: unitInput }),
      });
      invalidateReports();
      const made = { code: run.code, cases: pluralize(totalOf(run.counts), 'case') };
      notifySuccess(
        sendsRequest
          ? translateNow('Run {code} created with {cases}. Its unit waits for approval.', made)
          : translateNow('Run {code} created with {cases}.', made),
      );
      onDone(run);
    } catch (err) {
      const mapped = handleRunError(
        err,
        (message) => form.setError('code', { type: 'server', message }),
        (message) => setFormError(message.replace('change its runs', 'add runs')),
      );
      if (mapped) return;
      if (isRecordChanged(err)) setUnitRefused(true);
      else if (err instanceof ApiError && err.code === 'NO_CASES')
        setFormError(
          'No test cases match these filters. Widen the case set, sections, priorities, tags or review statuses.',
        );
      else notifyError(err, 'Could not create the run');
    }
  };
  /** Both parts say what they miss; the focus goes to the upper one. */
  const onSubmit = async (e: SyntheticEvent) => {
    e.preventDefault();
    const unitInput = await unit.check();
    await form.handleSubmit(async (values) => {
      if (unitInput !== false) await createRun(values, unitInput);
    })();
  };

  const statusError = errorAt(form.formState.errors, 'caseStatuses');

  return (
    <Form {...form}>
      <form onSubmit={onSubmit} noValidate className="flex flex-col gap-4">
        <FormAlert message={formError} title={t('Run not created')} />
        <div className="grid gap-4 sm:grid-cols-2">
          <FormField
            control={form.control}
            name="suiteId"
            render={({ field }) => (
              <FormItem>
                <FormLabel>{t('Suite')}</FormLabel>
                <FormControl>
                  <ComboboxSelect
                    options={suiteList.map((s) => ({ value: String(s.id), label: s.name }))}
                    value={field.value}
                    onChange={(id) => {
                      chooseSuite(id);
                      // Picked by hand (unlike the only suite of a project): typed work.
                      setValue('suiteId', id, { shouldDirty: true });
                    }}
                    placeholder={suites.isPending ? t('Loading suites…') : t('Choose a suite')}
                    emptyText={t('No suites')}
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <TextField
            control={form.control}
            name="code"
            label={t('Test ID')}
            placeholder={t('e.g. KR_01')}
            mono
            required
          />
          <TextField
            control={form.control}
            name="scenario"
            label={t('Scenario / configuration')}
            placeholder={t('e.g. AP mode · iOS')}
          />
          <TextField
            control={form.control}
            name="reportDocNo"
            label={t('Report Doc No.')}
            placeholder={t('From the company system')}
            mono
          />
          <TesterField control={form.control} name="testerId" projectId={projectId} />
          <BuildField
            control={form.control}
            name="buildId"
            projectId={projectId}
            releaseId={releaseId}
          />
          <DateField control={form.control} name="dueDate" label={t('Due date')} />
          <DateField control={form.control} name="testedDate" label={t('Tested date')} />
        </div>

        <LabeledDivider label={t('Cases to include')} />
        <p className="-mt-2 text-sm text-muted-foreground">
          {suite ? (
            <>
              <MonoId>{suite.prefix}</MonoId> · {pluralize(suite.caseCount, 'case')}{' '}
              {t('in the suite. Leave a filter empty to include everything; filters are combined.')}
            </>
          ) : (
            'Choose a suite to filter its cases.'
          )}
        </p>
        <FormField
          control={form.control}
          name="caseSetId"
          render={({ field }) => (
            <FormItem>
              <FormLabel>{t('Case set')}</FormLabel>
              <FormControl>
                <CaseSetField
                  projectId={projectId}
                  suiteId={suite?.id ?? null}
                  value={field.value}
                  onChange={field.onChange}
                />
              </FormControl>
              <FormDescription>
                {t('Only the cases of this set; the other filters still apply')}
              </FormDescription>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="sectionIds"
          render={({ field }) => (
            <FormItem>
              <FormLabel>{t('Sections')}</FormLabel>
              <FormControl>
                <MultiSelect
                  options={sections}
                  value={field.value}
                  onChange={field.onChange}
                  placeholder={t('All sections')}
                  emptyText={t('No sections')}
                  disabled={!suite || tree.isPending}
                />
              </FormControl>
              <FormDescription>{t('A section includes its sub-sections')}</FormDescription>
              <FormMessage />
            </FormItem>
          )}
        />
        <div className="flex flex-col gap-2">
          <p id="run-priority-label" className="text-sm font-medium">
            {t('Priority')}
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <ToggleGroup
              type="multiple"
              variant="outline"
              size="sm"
              aria-labelledby="run-priority-label"
              value={priorities}
              onValueChange={(v) =>
                setValue('priorities', v as CasePriority[], { shouldDirty: true })
              }
              className="flex-wrap gap-2"
            >
              {CASE_PRIORITIES.map((p) => (
                <ToggleGroupItem
                  key={p}
                  value={p}
                  className="flex-none rounded-full! border! px-3 data-[state=on]:font-semibold"
                >
                  {CASE_PRIORITY_LABELS[p]}
                </ToggleGroupItem>
              ))}
            </ToggleGroup>
            {priorities.length === 0 && (
              <span className="text-xs text-muted-foreground">{t('Any priority')}</span>
            )}
          </div>
        </div>
        <FormField
          control={form.control}
          name="tags"
          render={({ field }) => (
            <FormItem>
              <FormLabel>{t('Tags')}</FormLabel>
              <FormControl>
                <MultiSelect
                  options={tagOptions}
                  value={field.value}
                  onChange={field.onChange}
                  placeholder={t('Any tag')}
                  emptyText={tags.isError ? t('Tags could not be loaded') : t('No tags')}
                />
              </FormControl>
              <FormDescription>{t('Cases with at least one of these tags')}</FormDescription>
              <FormMessage />
            </FormItem>
          )}
        />
        <fieldset className="flex flex-col gap-1.5">
          <legend className="text-sm font-medium">{t('Review status of the cases')}</legend>
          <p className="text-xs text-muted-foreground">
            {t('Only approved (ready) cases by default')}
          </p>
          <div className="mt-1 flex flex-wrap gap-5">
            {statusChoices.map((s) => {
              const id = `run-case-status-${s}`;
              return (
                <div key={s} className="flex items-center gap-2">
                  <Checkbox
                    id={id}
                    checked={caseStatuses.includes(s)}
                    aria-invalid={statusError ? true : undefined}
                    onCheckedChange={(checked) =>
                      setValue(
                        'caseStatuses',
                        checked
                          ? [...caseStatuses, s]
                          : caseStatuses.filter((x: SelectableStatus) => x !== s),
                        { shouldDirty: true, shouldValidate: form.formState.isSubmitted },
                      )
                    }
                  />
                  <Label htmlFor={id} className="font-normal">
                    {CASE_STATUS_LABELS[s]}
                  </Label>
                </div>
              );
            })}
          </div>
          {statusError && <p className="text-xs text-destructive">{statusError}</p>}
        </fieldset>

        <LabeledDivider label={t('Test environment')} />
        <NewRunUnit unit={unit} environment={environment} hasTestDate={testedDate !== null} />
        {isUnitRefused && <RecordChangedNotice />}
        <EnvEditor
          value={environment}
          onChange={(rows) =>
            setValue('environment', rows, {
              shouldDirty: true,
              shouldValidate: form.formState.isSubmitted,
            })
          }
          errorOf={(i, part) => errorAt(form.formState.errors, `environment.${i}.${part}`)}
          emptyText={
            suite
              ? t(
                  'This suite has no environment template. Add the items you record for this configuration.',
                )
              : t('Choose a suite — its environment template fills this list.')
          }
        />

        <FormButtons
          sticky
          onCancel={requestClose}
          submitLabel={
            sendsRequest ? t('Create test run and send for approval') : t('Create test run')
          }
          loading={create.isPending}
          disabled={unit.isLoading}
        />
      </form>
    </Form>
  );
}
