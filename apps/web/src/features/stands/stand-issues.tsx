'use client';

import { createStandIssueSchema, type StandIssueDTO } from '@tmt/shared';
import { useState } from 'react';
import { QueryState } from '@/components/common/error-alert';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { schemaErrors } from '@/lib/form-errors';
import { notifyError, notifySuccess } from '@/lib/notify';
import { useCreateStandIssue, useResolveStandIssue, useStandIssues } from '@/services/stands';
import { FIELD, FieldError, FormDialog, LABEL } from './stand-forms';
import { useStandsDates, useStandsT } from './stand-i18n';

/** Report a problem on a stand (anyone signed in); the technicians are told. */
export function IssueForm({
  standId,
  standCode,
  onClose,
}: {
  standId: number;
  standCode: string;
  onClose: () => void;
}) {
  const create = useCreateStandIssue();
  const t = useStandsT();
  const [text, setText] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});

  const submit = async () => {
    const found = schemaErrors(createStandIssueSchema, { text });
    if (Object.keys(found).length > 0) return setErrors(found);
    try {
      await create.mutateAsync({ standId, text });
      notifySuccess(t('Problem reported. The technicians were told.'));
      onClose();
    } catch (err) {
      notifyError(err, t('Could not report the problem'));
    }
  };

  return (
    <FormDialog
      title={t('Report a problem at {code}', { code: standCode })}
      description={t('Say what is wrong, e.g. a broken unit, a missing cable or remote.')}
      onClose={onClose}
      onSubmit={() => void submit()}
      submitLabel={t('Report')}
      pending={create.isPending}
    >
      <div className={FIELD}>
        <label htmlFor="issue-text" className={LABEL}>
          {t('What is wrong')}
        </label>
        <Textarea
          id="issue-text"
          autoFocus
          rows={4}
          value={text}
          onChange={(e) => setText(e.target.value)}
          aria-invalid={!!errors.text}
        />
        <FieldError message={errors.text} />
      </div>
    </FormDialog>
  );
}

/** Problems reported on one stand; technicians and administrators can mark them resolved. */
export function StandIssues({ standId, canResolve }: { standId: number; canResolve: boolean }) {
  const query = useStandIssues({ standId, status: 'open' });
  const resolve = useResolveStandIssue();
  const t = useStandsT();
  const fmt = useStandsDates();

  const done = async (issue: StandIssueDTO) => {
    try {
      await resolve.mutateAsync({ issueId: issue.id });
      notifySuccess(t('Problem resolved.'));
    } catch (err) {
      notifyError(err, t('Could not resolve the problem'));
    }
  };

  return (
    <QueryState query={query}>
      {(query.data ?? []).length === 0 ? (
        <p className="text-sm text-muted-foreground">{t('No open problems.')}</p>
      ) : (
        <ul className="flex flex-col divide-y rounded-lg border bg-card">
          {(query.data ?? []).map((i) => (
            <li key={i.id} className="flex flex-col gap-1 px-3 py-2 text-sm">
              <p>{i.text}</p>
              <p className="text-xs text-muted-foreground">
                {t('Reported by {name} {when}', {
                  name: i.reportedBy.displayName,
                  when: fmt.relative(i.createdAt),
                })}
              </p>
              {canResolve && (
                <Button
                  size="sm"
                  variant="outline"
                  className="self-start"
                  aria-label={t('Resolve: {text}', { text: i.text })}
                  onClick={() => void done(i)}
                >
                  {t('Mark resolved')}
                </Button>
              )}
            </li>
          ))}
        </ul>
      )}
    </QueryState>
  );
}
