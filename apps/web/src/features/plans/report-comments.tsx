'use client';

import type { CommentDTO, PlanDTO, ReportReviewDTO } from '@tmt/shared';
import {
  Brush,
  CheckCircle2,
  ImagePlus,
  MapPin,
  MessageSquare,
  Reply,
  RotateCcw,
  Trash2,
  X,
} from 'lucide-react';
import { AnnotateDialog } from '@/features/collab/annotate-dialog';
import { useId, useRef, useState } from 'react';
import { confirmAction } from '@/components/common/confirm-host';
import { QueryState } from '@/components/common/error-alert';
import { IconButton } from '@/components/common/icon-button';
import { StatusPill } from '@/components/common/status-pill';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { pastedImageName } from '@/features/collab/dom';
import { UserAvatar } from '@/features/collab/user-avatar';
import { SectionCard } from '@/features/reports/report-ui';
import { useT } from '@/lib/i18n';
import {
  attachmentUrl,
  useAttachments,
  useComments,
  useCreateComment,
  useDeleteComment,
  useUploadAttachment,
} from '@/services/collab';
import { useResolveComment, useReviewAction } from '@/services/reviews';
import { formatDateTime, formatRelative } from '@/lib/format';
import { notifyError } from '@/lib/notify';
import { cn } from '@/lib/utils';
import { useAuth } from '@/providers/auth-provider';
import { useProject } from '@/providers/project-provider';

const FIXED_TONE = { fg: '#2B8A3E', bg: '#EBFBEE' };

/**
 * Review comments on one report (a topic of the plan, or the test plan document): threads with
 * replies and pictures; a thread stays open until someone marks it fixed.
 */
export function ReportComments({
  plan,
  topic,
  review,
  anchorLabel,
  onJump,
}: {
  plan: PlanDTO;
  topic: string;
  review: ReportReviewDTO | undefined;
  /** Name of the table cell a comment points at (test plan); null when the cell is gone. */
  anchorLabel?: (anchor: string) => string | null;
  /** Scrolls to the cell of a comment. */
  onJump?: (anchor: string) => void;
}) {
  const t = useT();
  const { projectId, can } = useProject();
  const reviewId = review?.id ?? null;
  const comments = useComments(projectId, 'topic_report', reviewId);
  const list = reviewId === null ? [] : (comments.data ?? []);
  const threads = list.filter((c) => c.parentId === null);
  const open = threads.filter((c) => !c.resolvedAt).length;
  const mayComment = can('commentReports');

  return (
    <SectionCard
      title={
        <span className="flex items-center gap-2">
          {t('Comments')}
          {open > 0 && (
            <span className="rounded-full bg-[#FFE3E3] px-2 text-xs font-bold text-[#C92A2A]">
              {t('{open} open', { open })}
            </span>
          )}
        </span>
      }
      subtitle={t(
        'Review notes for the tester. Name the part (e.g. “Purpose” or a Test ID); paste a screenshot to point at it.',
      )}
    >
      <div className="flex flex-col gap-3">
        {reviewId === null || threads.length === 0 ? (
          <p className="flex items-center gap-2 text-sm text-muted-foreground">
            <MessageSquare className="size-4" aria-hidden />

            {t('No comments yet.')}
          </p>
        ) : (
          <QueryState query={comments}>
            <ul className="m-0 flex list-none flex-col gap-3 p-0" aria-label={t('Comment threads')}>
              {threads.map((c) => (
                <Thread
                  key={c.id}
                  comment={c}
                  replies={list.filter((r) => r.parentId === c.id)}
                  planId={plan.id}
                  mayComment={mayComment}
                  where={c.anchor ? (anchorLabel?.(c.anchor) ?? 'A removed cell') : null}
                  onJump={c.anchor && onJump ? () => onJump(c.anchor!) : undefined}
                />
              ))}
            </ul>
          </QueryState>
        )}
        {mayComment && <Composer plan={plan} topic={topic} reviewId={reviewId} />}
      </div>
    </SectionCard>
  );
}

function Thread({
  comment,
  replies,
  planId,
  mayComment,
  where,
  onJump,
}: {
  comment: CommentDTO;
  replies: CommentDTO[];
  planId: number;
  mayComment: boolean;
  where: string | null;
  onJump?: () => void;
}) {
  const t = useT();
  const { projectId } = useProject();
  const resolve = useResolveComment(projectId, planId);
  const [replying, setReplying] = useState(false);
  const fixed = comment.resolvedAt !== null;

  const toggle = async () => {
    try {
      await resolve.mutateAsync({ commentId: comment.id, resolved: !fixed });
    } catch (err) {
      notifyError(err, fixed ? 'Could not reopen the comment' : 'Could not mark it fixed');
    }
  };

  return (
    <li
      aria-label={t('Comment by {name}', {
        name: comment.author?.displayName ?? t('Deleted user'),
      })}
      className={cn('rounded-lg border px-3 py-2.5', fixed && 'bg-muted/40')}
    >
      {where && (
        <Button
          type="button"
          variant="link"
          className="mb-1 h-auto justify-start gap-1 p-0 text-xs"
          onClick={onJump}
        >
          <MapPin className="size-3" aria-hidden />
          {where}
        </Button>
      )}
      <CommentItem
        comment={comment}
        actions={
          mayComment && (
            <Button
              variant="outline"
              size="sm"
              className="h-7"
              loading={resolve.isPending}
              onClick={() => void toggle()}
            >
              {!resolve.isPending && (fixed ? <RotateCcw /> : <CheckCircle2 />)}
              {fixed ? t('Reopen') : t('Mark fixed')}
            </Button>
          )
        }
        badge={
          fixed && (
            <StatusPill tone={FIXED_TONE}>
              {t('Fixed')}
              {comment.resolvedBy ? ` by ${comment.resolvedBy.displayName}` : ''}
            </StatusPill>
          )
        }
      />
      {replies.length > 0 && (
        <ul className="m-0 mt-2 ml-1.5 flex list-none flex-col gap-2 border-l-2 p-0 pl-3">
          {replies.map((r) => (
            <li key={r.id}>
              <CommentItem comment={r} />
            </li>
          ))}
        </ul>
      )}
      {mayComment &&
        (replying ? (
          <div className="mt-2 ml-1.5 pl-3">
            <Composer
              reviewId={comment.entityId}
              parentId={comment.id}
              onDone={() => setReplying(false)}
            />
          </div>
        ) : (
          <Button variant="ghost" size="sm" className="mt-1 h-7" onClick={() => setReplying(true)}>
            <Reply />

            {t('Reply')}
          </Button>
        ))}
    </li>
  );
}

function CommentItem({
  comment: c,
  actions,
  badge,
}: {
  comment: CommentDTO;
  actions?: React.ReactNode;
  badge?: React.ReactNode;
}) {
  const t = useT();
  const { projectId, role } = useProject();
  const { user } = useAuth();
  const remove = useDeleteComment(projectId);
  const mayDelete = c.author?.id === user?.id || role === 'lead';
  return (
    <div className="flex items-start gap-2.5">
      <UserAvatar user={c.author ?? { displayName: '?' }} size={26} />
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center justify-between gap-1.5">
          <p className="flex flex-wrap items-center gap-1.5 text-sm">
            <span className="font-semibold">{c.author?.displayName ?? t('Deleted user')}</span>
            <span className="text-xs text-muted-foreground" title={formatDateTime(c.createdAt)}>
              · {formatRelative(c.createdAt)}
            </span>
            {badge}
          </p>
          <div className="flex items-center gap-1">
            {actions}
            {mayDelete && (
              <IconButton
                label={t('Delete comment')}
                className="size-7"
                onClick={() =>
                  confirmAction({
                    title: 'Delete this comment?',
                    message: 'The comment, its replies and pictures are removed for everyone.',
                    confirmLabel: 'Delete',
                    danger: true,
                    onConfirm: () =>
                      remove
                        .mutateAsync({
                          commentId: c.id,
                          entityType: c.entityType,
                          entityId: c.entityId,
                        })
                        .catch((e) => notifyError(e, 'Could not delete the comment')),
                  })
                }
              >
                <Trash2 className="size-3.5" />
              </IconButton>
            )}
          </div>
        </div>
        <p className="text-sm whitespace-multiline">{c.body}</p>
        <Pictures commentId={c.id} />
      </div>
    </div>
  );
}

/** Pictures of a comment as thumbnails that open full size. */
function Pictures({ commentId }: { commentId: number }) {
  const { projectId } = useProject();
  const files = useAttachments(projectId, 'comment', commentId);
  const list = files.data ?? [];
  if (list.length === 0) return null;
  return (
    <div className="mt-1.5 flex flex-wrap gap-2">
      {list.map((a) =>
        a.mimeType.startsWith('image/') ? (
          <a
            key={a.id}
            href={attachmentUrl(projectId, a.id)}
            target="_blank"
            rel="noreferrer"
            title={a.fileName}
          >
            {/* eslint-disable-next-line @next/next/no-img-element -- served by the API */}
            <img
              src={attachmentUrl(projectId, a.id)}
              alt={a.fileName}
              className="h-20 max-w-40 rounded border object-cover"
            />
          </a>
        ) : (
          <a
            key={a.id}
            href={attachmentUrl(projectId, a.id, true)}
            className="text-sm text-primary underline"
          >
            {a.fileName}
          </a>
        ),
      )}
    </div>
  );
}

/**
 * New comment or reply: text plus pictures (picked or pasted with Ctrl+V). The review row is
 * created on the first comment of a report.
 */
export function Composer({
  plan,
  topic,
  reviewId,
  parentId,
  anchor,
  onDone,
  autoFocus,
}: {
  plan?: PlanDTO;
  topic?: string;
  reviewId: number | null;
  parentId?: number;
  /** Cell of the test plan table the new comment points at. */
  anchor?: string;
  onDone?: () => void;
  autoFocus?: boolean;
}) {
  const t = useT();
  const { projectId } = useProject();
  const id = useId();
  const create = useCreateComment(projectId);
  const upload = useUploadAttachment(projectId);
  const ensure = useReviewAction(projectId, plan?.id ?? 0);
  const [body, setBody] = useState('');
  const [files, setFiles] = useState<{ file: Blob; name: string }[]>([]);
  const [busy, setBusy] = useState(false);
  const [drawing, setDrawing] = useState<number | null>(null);
  const picker = useRef<HTMLInputElement>(null);

  const submit = async () => {
    const text = body.trim();
    if (!text) return;
    setBusy(true);
    try {
      let target = reviewId;
      if (target === null)
        target = (await ensure.mutateAsync({ action: 'ensure', topic: topic! })).id!;
      const c = await create.mutateAsync({
        entityType: 'topic_report',
        entityId: target,
        body: text,
        ...(parentId !== undefined && { parentId }),
        ...(anchor !== undefined && { anchor }),
      });
      for (const f of files) {
        await upload.mutateAsync({
          entityType: 'comment',
          entityId: c.id,
          file: f.file,
          fileName: f.name,
        });
      }
      setBody('');
      setFiles([]);
      onDone?.();
    } catch (err) {
      notifyError(err, 'Could not add the comment');
    } finally {
      setBusy(false);
    }
  };

  const label = parentId === undefined ? 'Add a comment' : 'Write a reply';
  return (
    <div className="flex flex-col gap-1.5">
      <Textarea
        id={`${id}-body`}
        autoFocus={autoFocus}
        aria-label={t(label)}
        placeholder={t('{label}… (paste a screenshot, Ctrl+Enter to send)', { label: t(label) })}
        rows={2}
        maxLength={5000}
        value={body}
        onChange={(e) => setBody(e.currentTarget.value)}
        onPaste={(e) => {
          const images = Array.from(e.clipboardData.files).filter((f) =>
            f.type.startsWith('image/'),
          );
          if (images.length === 0) return;
          e.preventDefault();
          setFiles((prev) => [
            ...prev,
            ...images.map((f) => ({ file: f, name: pastedImageName(f) })),
          ]);
        }}
        onKeyDown={(e) => {
          if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
            e.preventDefault();
            void submit();
          }
        }}
      />
      {files.length > 0 && (
        <ul className="m-0 flex list-none flex-wrap gap-1.5 p-0" aria-label={t('Pictures to send')}>
          {files.map((f, i) => (
            <li
              key={`${f.name}-${i}`}
              className="flex items-center gap-1 rounded border bg-muted/40 px-2 py-0.5 text-xs"
            >
              {f.name}
              <IconButton
                label={t('Draw on {name}', { name: f.name })}
                className="size-5"
                onClick={() => setDrawing(i)}
              >
                <Brush className="size-3" />
              </IconButton>
              <IconButton
                label={t('Remove {name}', { name: f.name })}
                className="size-5"
                onClick={() => setFiles((prev) => prev.filter((_, j) => j !== i))}
              >
                <X className="size-3" />
              </IconButton>
            </li>
          ))}
        </ul>
      )}
      <AnnotateDialog
        image={drawing === null ? null : (files[drawing]?.file ?? null)}
        onClose={() => setDrawing(null)}
        onDone={(png) => {
          setFiles((prev) =>
            prev.map((f, j) =>
              j === drawing ? { file: png, name: f.name.replace(/\.\w+$/, '') + '-marked.png' } : f,
            ),
          );
          setDrawing(null);
        }}
      />
      <div className="flex justify-end gap-2">
        <input
          ref={picker}
          type="file"
          accept="image/*"
          multiple
          hidden
          aria-label={t('Pictures')}
          onChange={(e) => {
            const picked = Array.from(e.currentTarget.files ?? []);
            setFiles((prev) => [...prev, ...picked.map((f) => ({ file: f, name: f.name }))]);
            e.currentTarget.value = '';
          }}
        />
        {onDone && (
          <Button variant="ghost" size="sm" onClick={onDone}>
            {t('Cancel')}
          </Button>
        )}
        <Button variant="outline" size="sm" onClick={() => picker.current?.click()}>
          <ImagePlus />

          {t('Picture')}
        </Button>
        <Button size="sm" onClick={() => void submit()} loading={busy} disabled={!body.trim()}>
          {parentId === undefined ? t('Comment|send') : t('Reply')}
        </Button>
      </div>
    </div>
  );
}
