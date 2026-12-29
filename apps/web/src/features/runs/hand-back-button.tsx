'use client';

import type { RunDTO } from '@tmt/shared';
import { Undo2 } from 'lucide-react';
import { confirmAction } from '@/components/common/confirm-host';
import { Button } from '@/components/ui/button';
import { translateNow, useT } from '@/lib/i18n';
import { notifyError, notifySuccess } from '@/lib/notify';
import { useAuth } from '@/providers/auth-provider';
import { useProject } from '@/providers/project-provider';
import { useHandBackRun } from '@/services/runs';

/**
 * "Hand back run": the tester gives their own run back, a lead or manager anybody's. Not offered
 * when the plan is completed or the run is finished; the server refuses those too.
 */
export function HandBackButton({ run }: { run: RunDTO }) {
  const t = useT();
  const { user } = useAuth();
  const { projectId, can } = useProject();
  const handBack = useHandBackRun(projectId);
  const own = run.tester !== null && run.tester.id === user?.id;
  const allowed = own ? can('handBackRuns') : can('assignTopics');
  const finished = run.judgement !== null || run.counts.untested === 0;
  if (!run.tester || !allowed || finished || run.planStatus === 'completed') return null;

  const send = async () => {
    try {
      await handBack.mutateAsync(run.id);
      notifySuccess(translateNow('Run {code} handed back.', { code: run.code }));
    } catch (err) {
      notifyError(err, 'Could not hand back the run');
    }
  };

  return (
    <Button
      type="button"
      variant="outline"
      loading={handBack.isPending}
      onClick={() =>
        confirmAction({
          title: translateNow('Hand back {code}?', { code: run.code }),
          message: translateNow('The run has no tester afterwards. Results and drafts stay.'),
          confirmLabel: translateNow('Hand back run'),
          onConfirm: send,
        })
      }
    >
      {!handBack.isPending && <Undo2 />}
      {t('Hand back run')}
    </Button>
  );
}
