'use client';

import {
  runUnitRecord,
  type CatalogSetLabel,
  type CatalogProposalDTO,
  type RunDTO,
  type RunUnitDTO,
  type RunUnitInput,
} from '@tmt/shared';
import { Check, Pencil, Plus, RefreshCw, RotateCcw, Undo2 } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';
import { ErrorAlert } from '@/components/common/error-alert';
import { MonoId } from '@/components/common/mono-id';
import { Button } from '@/components/ui/button';
import { WithdrawDialog } from '@/features/catalog/approvals/withdraw-dialog';
import { SetLabelPill } from '@/features/catalog/set-label-pill';
import { useCanEditCatalog, useCanProposeCatalog } from '@/features/catalog/use-catalog-rights';
import { useModalTarget } from '@/hooks/use-modal-target';
import { translateNow, useT } from '@/lib/i18n';
import { notifySuccess } from '@/lib/notify';
import { routes } from '@/lib/routes';
import { useProject } from '@/providers/project-provider';
import { useCatalogModel } from '@/services/catalog';
import { useSaveRunUnit } from '@/services/run-unit';
import { CorrectUnitDialog } from './correct-unit-dialog';
import { useBoxFocus } from './use-box-focus';
import { ChangedRows } from './unit-fields';
import {
  changedRows,
  changeValues,
  offeredValues,
  OTHER_IDS,
  readAgainValues,
  resolveUnit,
  type UnitFormValues,
} from './unit-model';
import { NoIdsPill, UnitPill } from './unit-pill';
import { UnitLabelQuestion } from './unit-questions';
import { UnitState } from './unit-state';
import { testOf } from './unit-text';

/** The unit of a run with what can be done about it (picture 10b). */
export function UnitBox({
  run,
  unit,
  canChange,
  onEdit,
  onRerun,
}: {
  run: RunDTO;
  unit: RunUnitDTO;
  /** The plan is open and the person records results. */
  canChange: boolean;
  /** Opens the editor in this place. */
  onEdit: (initial: UnitFormValues) => void;
  onRerun?: () => void;
}) {
  const t = useT();
  const { projectId } = useProject();
  const canEditCatalog = useCanEditCatalog();
  const canPropose = useCanProposeCatalog();
  const save = useSaveRunUnit(projectId, run.id);
  const withdrawing = useModalTarget<CatalogProposalDTO>();
  const correcting = useModalTarget<RunUnitDTO>();
  const [label, setLabel] = useState<CatalogSetLabel | ''>('');
  const { state, class: cls, proposal, reading, offer } = unit;
  const isUnconfirmed = state === 'unconfirmed';
  const model = useCatalogModel(isUnconfirmed && cls ? cls.modelId : null);
  const copied = model.data?.classes.find((c) => c.id === cls?.id);

  const boxFocus = useBoxFocus(`${state} ${unit.updatedAt}`);
  const send = async (input: RunUnitInput) => {
    // The pressed button goes with the old state; on the page the next key would record a result.
    boxFocus.focus();
    try {
      await save.mutateAsync({ unit: input, updatedAt: unit.updatedAt });
      notifySuccess(translateNow('Unit of {run} saved.', { run: run.code }));
    } catch {
      // Shown in the box.
    }
  };
  const same = (() => {
    if (!offer || !copied || !cls) return null;
    const initial = offeredValues(unit, offer);
    const record = runUnitRecord(copied);
    const { input, plan } = resolveUnit(initial, {
      classId: cls.id,
      isRetired: cls.retired,
      record,
      unit,
      test: testOf(run),
    });
    return { initial, input, isReady: plan.step === 'link' || plan.step === 'join' };
  })();
  const sameIds = () => same && (same.isReady ? void send(same.input) : onEdit(same.initial));

  const change = (
    <Button size="sm" variant="outline" onClick={() => onEdit(changeValues(unit))}>
      <Pencil />
      {t('Change|unit')}
    </Button>
  );
  const isNothingToDo = state === 'corrected_later' && !unit.finalSince && !unit.labelQuestion;
  return (
    <div {...boxFocus.props} className="flex min-w-0 flex-col items-start gap-3 text-sm">
      <div className="flex flex-wrap items-center gap-2">
        {cls ? (
          <Link
            href={routes.catalogModel(cls.modelId, 'classes')}
            className="rounded text-primary outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring"
          >
            <MonoId className="font-semibold">{reading?.classCode ?? cls.code}</MonoId>
          </Link>
        ) : (
          <span className="text-muted-foreground">{t('No unit')}</span>
        )}
        <UnitLabelPill unit={unit} />
        <UnitPill state={state} />
        {isUnconfirmed && copied && copied.periods.length + copied.linkedSets.length === 0 && (
          <NoIdsPill />
        )}
      </div>
      <UnitState unit={unit} />
      {canChange && same?.isReady && (
        <ChangedRows
          rows={changedRows(run.environment, unit, { classCode: cls!.code, ...offer!.ids })}
        />
      )}
      {canChange && unit.labelQuestion && reading && cls && (
        <div className="flex flex-wrap items-end gap-3">
          <UnitLabelQuestion value={label} onChange={setLabel} disabled={save.isPending} />
          <Button
            size="sm"
            loading={save.isPending}
            disabled={label === ''}
            onClick={() =>
              label !== '' &&
              void send({
                ...reading.ids,
                classId: cls.id,
                configurationId: null,
                wrongConfigurationId: null,
                label,
              })
            }
          >
            {t('Save')}
          </Button>
        </div>
      )}
      <ErrorAlert title={t('Could not save the unit')} error={save.error} />
      <div className="flex flex-wrap items-center gap-2 empty:hidden">
        {canChange && state === 'not_recorded' && (
          <Button size="sm" variant="outline" onClick={() => onEdit(readAgainValues(unit))}>
            <Plus />
            {t('Record the unit')}
          </Button>
        )}
        {canChange && isUnconfirmed && (
          <>
            {offer && (
              <Button
                size="sm"
                variant="outline"
                loading={save.isPending || model.isPending}
                disabled={!same}
                onClick={sameIds}
              >
                <Check />
                {t('Same IDs')}
              </Button>
            )}
            <Button
              size="sm"
              variant="outline"
              disabled={save.isPending}
              onClick={() => onEdit(readAgainValues(unit, OTHER_IDS))}
            >
              {t('Type other IDs')}
            </Button>
          </>
        )}
        {canChange && (state === 'rejected' || state === 'withdrawn') && (
          <Button size="sm" variant="outline" onClick={() => onEdit(readAgainValues(unit))}>
            <RefreshCw />
            {t('Read again')}
          </Button>
        )}
        {canChange && ['waiting', 'approved', 'approved_other', 'known'].includes(state) && change}
        {canChange && state === 'waiting' && proposal?.own && (
          <Button size="sm" variant="outline" onClick={() => withdrawing.open(proposal)}>
            <Undo2 />
            {t('Withdraw|request')}
          </Button>
        )}
        {state === 'waiting' && proposal && canEditCatalog && (
          <Button asChild size="sm" variant="outline">
            <Link href={routes.catalogApprovals({ proposal: proposal.id })}>
              {t('Review|request')}
            </Link>
          </Button>
        )}
        {canChange && state === 'known' && (canEditCatalog || canPropose) && (
          <Button size="sm" variant="outline" onClick={() => correcting.open(unit)}>
            {canEditCatalog ? t('Correct an ID') : t('Propose a correction')}
          </Button>
        )}
        {unit.finalSince && onRerun && (
          <Button size="sm" variant="outline" onClick={onRerun}>
            <RotateCcw />
            {t('Re-run')}
          </Button>
        )}
        {isNothingToDo && (
          <p className="text-[13px] text-muted-foreground">{t('Nothing to do here.')}</p>
        )}
      </div>
      {withdrawing.opened && withdrawing.target && (
        <WithdrawDialog
          key={withdrawing.key}
          proposal={withdrawing.target}
          onClose={() => {
            withdrawing.close();
            boxFocus.focusAfterDialog();
          }}
        />
      )}
      {correcting.opened && correcting.target && (
        <CorrectUnitDialog
          key={correcting.key}
          run={run}
          unit={correcting.target}
          onClose={() => {
            correcting.close();
            boxFocus.focusAfterDialog();
          }}
        />
      )}
    </div>
  );
}

/** Develop or Final as it counts; while there is no set, as it was read. */
export function UnitLabelPill({ unit }: { unit: RunUnitDTO }) {
  const label = unit.label ?? unit.reading?.label;
  return label ? <SetLabelPill label={label} /> : null;
}
