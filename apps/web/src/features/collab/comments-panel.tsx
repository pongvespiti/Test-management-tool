'use client';

import type { CommentEntityType } from '@tmt/shared';
import { ArrowRight, MessageSquare, Trash2 } from 'lucide-react';
import { useRef, useState } from 'react';
import { confirmAction } from '@/components/common/confirm-host';
import { QueryState } from '@/components/common/error-alert';
import { IconButton } from '@/components/common/icon-button';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Kbd } from '@/components/ui/kbd';
import { Textarea } from '@/components/ui/textarea';
import { useT } from '@/lib/i18n';
import { useComments, useCreateComment, useDeleteComment } from '@/services/collab';
import { formatDateTime, formatRelative } from '@/lib/format';
import { notifyError } from '@/lib/notify';
import { useAuth } from '@/providers/auth-provider';
import { useProject } from '@/providers/project-provider';
import { UserAvatar } from './user-avatar';

/** Discussion on a run case or defect: oldest first, the author or a lead may delete. */
export function CommentsPanel({
  entityType,
  entityId,
  canComment,
  caseAuthorId,
  sendStyle = false,
}: {
  entityType: CommentEntityType;
  entityId: number;
  canComment: boolean;
  /** Comments by this user get a "Case author" badge (the run case Comments tab). */
  caseAuthorId?: number | null;
  /** Composer of the run case Comments tab: "Send" with an arrow and a Ctrl+Enter hint. */
  sendStyle?: boolean;
}) {
  const t = useT();
  const { projectId, role } = useProject();
  const { user } = useAuth();
  const comments = useComments(projectId, entityType, entityId);
  const create = useCreateComment(projectId);
  const remove = useDeleteComment(projectId);
  const [body, setBody] = useState('');
  const box = useRef<HTMLTextAreaElement>(null);
  const send = useRef<HTMLButtonElement>(null);
  const list = comments.data ?? [];

  const submit = async () => {
    const text = body.trim();
    if (!text) return;
    try {
      await create.mutateAsync({ entityType, entityId, body: text });
      setBody('');
      // Sending switches the button off, which drops its focus; a person who went on keeps theirs.
      const focused = document.activeElement;
      if (focused === document.body || focused === send.current) box.current?.focus();
    } catch (err) {
      notifyError(err, 'Could not add the comment');
    }
  };

  return (
    <div className="flex flex-col gap-3">
      <QueryState query={comments}>
        {list.length === 0 ? (
          <p className="flex items-center gap-2 text-sm text-muted-foreground">
            <MessageSquare className="size-4" aria-hidden />

            {t('No comments yet.')}
          </p>
        ) : (
          <ul className="m-0 flex list-none flex-col gap-3 p-0">
            {list.map((c) => {
              const mayDelete = c.author?.id === user?.id || role === 'lead';
              return (
                <li key={c.id} className="flex items-start gap-2.5">
                  <UserAvatar user={c.author ?? { displayName: '?' }} size={28} />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center justify-between gap-1.5">
                      <p className="text-sm">
                        <span className="font-semibold">
                          {c.author?.displayName ?? t('Deleted user')}
                        </span>{' '}
                        {caseAuthorId != null && c.author?.id === caseAuthorId && (
                          <Badge variant="outline" className="mr-1 px-1.5 py-0 text-[11px]">
                            {t('Case author')}
                          </Badge>
                        )}
                        <span
                          className="text-xs text-muted-foreground"
                          title={formatDateTime(c.createdAt)}
                        >
                          · {formatRelative(c.createdAt)}
                        </span>
                      </p>
                      {mayDelete && (
                        <IconButton
                          label={t('Delete comment')}
                          className="size-7"
                          onClick={() =>
                            confirmAction({
                              title: 'Delete this comment?',
                              message: 'The comment is removed for everyone.',
                              confirmLabel: 'Delete',
                              danger: true,
                              onConfirm: () =>
                                remove
                                  .mutateAsync({ commentId: c.id, entityType, entityId })
                                  .catch((e) => notifyError(e, 'Could not delete the comment')),
                            })
                          }
                        >
                          <Trash2 className="size-3.5" />
                        </IconButton>
                      )}
                    </div>
                    <p className="text-sm whitespace-multiline">{c.body}</p>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </QueryState>
      {canComment && (
        <div className="flex flex-col gap-1.5">
          <Textarea
            ref={box}
            aria-label={t('Add a comment')}
            placeholder={
              sendStyle ? t('Write a comment…') : t('Add a comment… (Ctrl+Enter to send)')
            }
            rows={sendStyle ? 3 : 2}
            maxLength={5000}
            value={body}
            onChange={(e) => setBody(e.currentTarget.value)}
            onKeyDown={(e) => {
              if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
                e.preventDefault();
                void submit();
              }
            }}
          />
          <div className={sendStyle ? 'flex items-center justify-between' : 'flex justify-end'}>
            {sendStyle && (
              <span className="flex items-center gap-1 text-xs text-muted-foreground">
                <Kbd>Ctrl</Kbd> <Kbd>Enter</Kbd> {t('to send')}
              </span>
            )}
            <Button
              ref={send}
              size="sm"
              onClick={() => void submit()}
              loading={create.isPending}
              disabled={!body.trim()}
            >
              {sendStyle ? (
                <>
                  {t('Send')}
                  <ArrowRight />
                </>
              ) : (
                t('Comment|send')
              )}
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
