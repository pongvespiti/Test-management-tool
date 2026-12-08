'use client';

import { REQUIREMENT_SOURCES, type RequirementListItemDTO } from '@tmt/shared';
import { FileSpreadsheet, FunnelX, Plus, RefreshCw, ScrollText } from 'lucide-react';
import { useMemo, useState } from 'react';
import { BulkBar, BulkBarButton } from '@/components/common/bulk-bar';
import { confirmAction } from '@/components/common/confirm-host';
import { EmptyState } from '@/components/common/empty-state';
import { QueryState } from '@/components/common/error-alert';
import { FilterBar, type FilterField } from '@/components/common/filter-bar';
import { GroupByMenu } from '@/components/common/group-by-menu';
import { SearchInput } from '@/components/common/list-controls';
import { PageHeader } from '@/components/common/page-header';
import { ValueMenu } from '@/components/common/value-menu';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { useDebouncedCallback } from '@/hooks/use-debounce';
import { useModalTarget } from '@/hooks/use-modal-target';
import { useStoredChoice } from '@/hooks/use-stored-choice';
import { useUrlSearchParams } from '@/hooks/use-url-search-params';
import { pluralize } from '@/lib/format';
import { translateNow, useT } from '@/lib/i18n';
import { REQUIREMENT_SOURCE_LABELS } from '@/lib/labels';
import { notifyError, notifySuccess } from '@/lib/notify';
import { enumsOf, listParam } from '@/lib/url-lists';
import { useProject } from '@/providers/project-provider';
import { useIntegrationsStatus } from '@/services/integrations';
import {
  useDeleteRequirement,
  useRequirement,
  useRequirements,
  useReviewRequirement,
  useSyncRequirementsFromJira,
} from '@/services/requirements';
import { ImportRequirementsDialog } from './import-dialog';
import { JiraImportDialog } from './jira-dialog';
import { BulkLinkCasesDialog, LinkCasesDialog } from './link-cases-dialog';
import { RequirementDialog } from './requirement-dialog';
import { jiraResultText } from './requirement-format';
import { RequirementForm } from './requirement-form';
import { TogglePills } from './requirement-pills';
import {
  countBySource,
  filterRequirements,
  groupRequirements,
  REQUIREMENT_GROUPING_VALUES,
  REQUIREMENT_GROUPINGS,
  requirementSortOf,
  sortRequirements,
} from './requirements-model';
import { RequirementsTable } from './requirements-table';

const GROUP_BY_KEY = 'tmt:requirementsGroupBy';

/** Route `/projects/[projectId]/requirements`: what the project must satisfy and the cases that test it (board 4B). */
export function RequirementsPage() {
  const t = useT();
  const { project, projectId, can } = useProject();
  const [params, setParams] = useUrlSearchParams();
  const sources = enumsOf(REQUIREMENT_SOURCES, params.get('source'));
  const noCases = params.get('nocases') === '1';
  const textChanged = params.get('changed') === '1';
  const sort = useMemo(() => requirementSortOf(params.get('sort'), params.get('dir')), [params]);
  const [groupBy, setGroupBy] = useStoredChoice(
    GROUP_BY_KEY,
    REQUIREMENT_GROUPING_VALUES,
    'document',
  );
  const creator = useModalTarget<'new'>();
  const importer = useModalTarget<'excel'>();
  const jira = useModalTarget<'jira'>();
  const viewer = useModalTarget<number>();
  const linker = useModalTarget<number>();
  const bulkLinker = useModalTarget<'link'>();
  const [selected, setSelected] = useState<ReadonlySet<number>>(new Set());
  const integrations = useIntegrationsStatus(projectId);
  const sync = useSyncRequirementsFromJira(projectId);
  const review = useReviewRequirement(projectId);
  const remove = useDeleteRequirement(projectId);
  const query = useRequirements(projectId);
  const all = useMemo(() => query.data ?? [], [query.data]);
  const canWrite = can('writeRequirements');
  const jiraOn = can('useIntegrations') && integrations.data?.jira?.enabled === true;

  const update = (patch: Record<string, string | null>) =>
    setParams((prev) => {
      const next = new URLSearchParams(prev);
      for (const [k, v] of Object.entries(patch)) {
        if (v) next.set(k, v);
        else next.delete(k);
      }
      return next;
    });

  // Search filters instantly; the address follows after a short pause.
  const urlText = params.get('q') ?? '';
  const [text, setText] = useState(urlText);
  const [syncedText, setSyncedText] = useState(urlText);
  if (urlText !== syncedText) {
    setSyncedText(urlText);
    if (text.trim() !== urlText) setText(urlText);
  }
  const commitText = useDebouncedCallback(
    (value: string) => update({ q: value.trim() || null }),
    300,
  );

  const visible = useMemo(
    () => sortRequirements(filterRequirements(all, { text, sources, noCases, textChanged }), sort),
    [all, text, sources, noCases, textChanged, sort],
  );
  const groups = useMemo(
    () => groupRequirements(visible, groupBy, (s) => REQUIREMENT_SOURCE_LABELS[s]),
    [visible, groupBy],
  );
  const sourceCounts = useMemo(
    () => countBySource(filterRequirements(all, { text, sources: [], noCases, textChanged })),
    [all, text, noCases, textChanged],
  );
  const filtering = text.trim() !== '' || sources.length > 0 || noCases || textChanged;
  const visibleIds = useMemo(() => visible.map((r) => r.id), [visible]);
  // Only rows still shown stay ticked (a filter can hide a ticked row).
  const ticked = useMemo(() => visible.filter((r) => selected.has(r.id)), [visible, selected]);

  const clearFilters = () => {
    commitText.cancel();
    setText('');
    update({ q: null, source: null, nocases: null, changed: null });
  };

  const filters: FilterField[] = [
    {
      id: 'source',
      label: 'Source',
      chip: sources.length === 0 ? null : chipOf(sources.map((s) => REQUIREMENT_SOURCE_LABELS[s])),
      onRemove: () => update({ source: null }),
      menu: (
        <ValueMenu
          name="Source"
          options={REQUIREMENT_SOURCES.map((s) => ({
            value: s,
            label: REQUIREMENT_SOURCE_LABELS[s],
            count: sourceCounts[s] ?? 0,
          }))}
          selected={sources}
          onChange={(v) => update({ source: listParam(v) })}
        />
      ),
    },
  ];

  const refreshFromJira = async () => {
    try {
      notifySuccess('Refreshed from Jira', jiraResultText(await sync.mutateAsync()));
    } catch (err) {
      notifyError(err, 'Could not read from Jira');
    }
  };

  const markReviewed = async () => {
    const wanted = ticked.filter((r) => r.needsReview);
    try {
      for (const r of wanted) await review.mutateAsync(r.id);
      notifySuccess(
        translateNow('{requirements} marked as reviewed.', {
          requirements: pluralize(wanted.length, 'requirement'),
        }),
      );
      setSelected(new Set());
    } catch (err) {
      notifyError(err, 'Could not mark the requirement as reviewed');
    }
  };

  const deleteTicked = () => {
    const wanted = [...ticked];
    confirmAction({
      title: translateNow('Delete {requirements}?', {
        requirements: pluralize(wanted.length, 'requirement'),
      }),
      message: (
        <>
          {translateNow('This cannot be undone.')}
          <span className="mt-2 block">
            {translateNow(
              'Their links to cases are removed; the cases stay. Cases that cite the ID in their References still do.',
            )}
          </span>
        </>
      ),
      confirmLabel: 'Delete',
      danger: true,
      onConfirm: async () => {
        try {
          for (const r of wanted) await remove.mutateAsync(r.id);
          notifySuccess(
            translateNow('{requirements} deleted.', {
              requirements: pluralize(wanted.length, 'requirement'),
            }),
          );
          setSelected(new Set());
        } catch (err) {
          notifyError(err, 'Could not delete the requirement');
        }
      },
    });
  };

  const newButton = canWrite && (
    <Button onClick={() => creator.open('new')}>
      <Plus /> {t('New requirement')}
    </Button>
  );

  return (
    <>
      <PageHeader
        help="requirements"
        title="Requirements"
        actions={
          <>
            {canWrite && can('import') && (
              <Button variant="outline" onClick={() => importer.open('excel')}>
                <FileSpreadsheet /> {t('Import Excel')}
              </Button>
            )}
            {canWrite && jiraOn && (
              <>
                <Button variant="outline" onClick={() => jira.open('jira')}>
                  {t('Read from Jira')}
                </Button>
                <Button
                  variant="outline"
                  onClick={() => void refreshFromJira()}
                  loading={sync.isPending}
                >
                  <RefreshCw /> {t('Refresh from Jira')}
                </Button>
              </>
            )}
            {newButton}
          </>
        }
      />
      <Card className="gap-0 overflow-hidden py-0">
        <FilterBar
          search={
            <SearchInput
              aria-label={t('Search requirements')}
              placeholder={t('ID or title')}
              value={text}
              count={query.data ? pluralize(visible.length, 'requirement') : undefined}
              onValueChange={(v) => {
                setText(v);
                commitText.run(v);
              }}
              onClear={() => {
                commitText.cancel();
                setText('');
                update({ q: null });
              }}
              className="max-w-[420px] min-w-0 flex-[1_1_260px]"
            />
          }
          quick={
            <TogglePills
              label="Quick filters"
              pills={[
                {
                  id: 'nocases',
                  label: 'No cases yet',
                  on: noCases,
                  count: all.filter((r) => r.caseCount === 0).length,
                },
                {
                  id: 'changed',
                  label: 'Text changed',
                  on: textChanged,
                  count: all.filter((r) => r.needsReview).length,
                },
              ]}
              onToggle={(id) =>
                id === 'nocases'
                  ? update({ nocases: noCases ? null : '1' })
                  : update({ changed: textChanged ? null : '1' })
              }
            />
          }
          filters={filters}
          onClearAll={clearFilters}
          view={
            <GroupByMenu choices={REQUIREMENT_GROUPINGS} value={groupBy} onChange={setGroupBy} />
          }
        />
        {ticked.length > 0 && (
          <BulkBar
            count={ticked.length}
            total={visibleIds.length}
            onSelectAll={(on) => setSelected(on ? new Set(visibleIds) : new Set())}
            onClear={() => setSelected(new Set())}
          >
            {canWrite && (
              <BulkBarButton onClick={() => bulkLinker.open('link')}>
                {t('Link to cases')}
              </BulkBarButton>
            )}
            {canWrite && ticked.some((r) => r.needsReview) && (
              <BulkBarButton onClick={() => void markReviewed()} disabled={review.isPending}>
                {t('Mark text change as reviewed')}
              </BulkBarButton>
            )}
            {canWrite && <BulkBarButton onClick={deleteTicked}>{t('Delete')}</BulkBarButton>}
          </BulkBar>
        )}
        <div className="border-t">
          <QueryState query={query}>
            {all.length === 0 ? (
              <EmptyState
                icon={<ScrollText className="size-6" strokeWidth={1.6} />}
                title={t('No requirements yet')}
                description={t(
                  'Import them from an Excel sheet, read them from Jira, or add one by hand. Then link cases, or write the requirement ID in a case’s References.',
                )}
                action={newButton || undefined}
              />
            ) : visible.length === 0 ? (
              <EmptyState
                compact
                icon={<FunnelX className="size-6" strokeWidth={1.6} />}
                title={t('No requirements match')}
                action={
                  filtering ? (
                    <Button variant="outline" onClick={clearFilters}>
                      {t('Clear filters')}
                    </Button>
                  ) : undefined
                }
              />
            ) : (
              <RequirementsTable
                groups={groups}
                grouped={groupBy !== 'none'}
                sort={sort}
                onSort={(next) =>
                  update({ sort: next.by, dir: next.dir === 'desc' ? 'desc' : null })
                }
                selected={selected}
                onSelect={(id, on) =>
                  setSelected((prev) => {
                    const next = new Set(prev);
                    if (on) next.add(id);
                    else next.delete(id);
                    return next;
                  })
                }
                onSelectAll={(on) => setSelected(on ? new Set(visibleIds) : new Set())}
                allIds={visibleIds}
                actions={{
                  canWrite,
                  onOpen: (r: RequirementListItemDTO) => viewer.open(r.id),
                  onLink: (r: RequirementListItemDTO) => linker.open(r.id),
                }}
              />
            )}
          </QueryState>
        </div>
        <p className="border-t px-4 py-3 text-xs text-muted-foreground">
          {t(
            'Ticking rows opens the bulk bar: Link to cases · Mark text change as reviewed · Delete. Row menu: Open · Link cases · Open in Jira.',
          )}
        </p>
      </Card>
      {creator.opened && (
        <RequirementForm
          key={creator.key}
          requirement={null}
          onClose={creator.close}
          onSaved={(saved) => viewer.open(saved.id)}
        />
      )}
      {importer.opened && <ImportRequirementsDialog key={importer.key} onClose={importer.close} />}
      {jira.opened && <JiraImportDialog key={jira.key} onClose={jira.close} />}
      {viewer.opened && viewer.target !== null && (
        <RequirementDialog key={viewer.key} requirementId={viewer.target} onClose={viewer.close} />
      )}
      {linker.opened && linker.target !== null && (
        <RowLinkDialog key={linker.key} requirementId={linker.target} onClose={linker.close} />
      )}
      {bulkLinker.opened && (
        <BulkLinkCasesDialog
          key={bulkLinker.key}
          requirementIds={ticked.map((r) => r.id)}
          onClose={bulkLinker.close}
          onDone={() => {
            bulkLinker.close();
            setSelected(new Set());
          }}
        />
      )}
      <span className="sr-only">{project.name}</span>
    </>
  );
}

/** "Excel, +1" for a chip that holds several values. */
function chipOf(values: readonly string[]): string {
  const [first = '', ...rest] = values;
  return rest.length === 0 ? first : `${first}, +${rest.length}`;
}

/** Link dialog opened from a row: loads the requirement first (the list rows carry no cases). */
function RowLinkDialog({ requirementId, onClose }: { requirementId: number; onClose: () => void }) {
  const { projectId } = useProject();
  const query = useRequirement(projectId, requirementId);
  return query.data ? <LinkCasesDialog requirement={query.data} onClose={onClose} /> : null;
}
