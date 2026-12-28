'use client';

import type {
  CatalogClassDTO,
  CatalogModelDetailDTO,
  CatalogPeriodDTO,
  CatalogProposalDTO,
} from '@tmt/shared';
import { useModalTarget } from '@/hooks/use-modal-target';
import { WithdrawDialog } from './approvals/withdraw-dialog';
import { useSetDialogs } from './change-points/use-set-dialogs';
import type { ClassDialogs } from './class-rows';
import { ClassStatusDialog } from './class-status-dialog';
import { CorrectSetDialog } from './correct-set-dialog';
import { ProposeDialog } from './propose/propose-dialog';
import type { ProposeTarget } from './propose/propose-model';
import { WaitingQuestion } from './propose/waiting-question';
import { RecordSetDialog } from './record-set-dialog';
import { ReferenceClassDialog } from './reference-class-dialog';

/** The dialogs of the Classes tab: what its rows open, and the one that stands open. */
export function useClassDialogs(model: CatalogModelDetailDTO) {
  const editing = useModalTarget<CatalogClassDTO>();
  const recording = useModalTarget<CatalogClassDTO>();
  /** Null = the class there is, for "Change" below the table. */
  const referring = useModalTarget<CatalogClassDTO | null>();
  const correcting = useModalTarget<{ cls: CatalogClassDTO; period: CatalogPeriodDTO }>();
  const proposing = useModalTarget<ProposeTarget>();
  const withdrawing = useModalTarget<CatalogProposalDTO>();
  /** A request waits for the class: is it the same as what the person wants to record? */
  const asking = useModalTarget<{ cls: CatalogClassDTO; goOn: () => void }>();
  const sets = useSetDialogs();

  const askFirst = (cls: CatalogClassDTO, goOn: () => void) =>
    cls.waiting.length > 0 ? asking.open({ cls, goOn }) : goOn();

  const open: ClassDialogs = {
    changeStatus: editing.open,
    record: (cls) => askFirst(cls, () => recording.open(cls)),
    makeReference: referring.open,
    correct: (cls, period) => askFirst(cls, () => correcting.open({ cls, period })),
    changeSet: sets.open,
    propose: proposing.open,
    withdraw: withdrawing.open,
  };

  const dialogs = (
    <>
      {editing.opened && editing.target && (
        <ClassStatusDialog
          key={editing.key}
          opened={editing.target}
          model={model}
          onClose={editing.close}
        />
      )}
      {asking.opened && asking.target && (
        <WaitingQuestion
          key={asking.key}
          cls={asking.target.cls}
          onClose={asking.close}
          onGoOn={() => {
            asking.close();
            asking.target?.goOn();
          }}
        />
      )}
      {recording.opened && recording.target && (
        <RecordSetDialog
          key={recording.key}
          opened={recording.target}
          model={model}
          onClose={recording.close}
        />
      )}
      {referring.opened && (
        <ReferenceClassDialog
          key={referring.key}
          model={model}
          chosen={referring.target}
          onClose={referring.close}
        />
      )}
      {correcting.opened && correcting.target && (
        <CorrectSetDialog
          key={correcting.key}
          opened={correcting.target.cls}
          period={correcting.target.period}
          model={model}
          onClose={correcting.close}
        />
      )}
      {proposing.opened && proposing.target && (
        <ProposeDialog
          key={proposing.key}
          target={proposing.target}
          model={model}
          onClose={proposing.close}
        />
      )}
      {withdrawing.opened && withdrawing.target && (
        <WithdrawDialog
          key={withdrawing.key}
          proposal={withdrawing.target}
          onClose={withdrawing.close}
        />
      )}
      {sets.dialog}
    </>
  );
  return { open, dialogs };
}
