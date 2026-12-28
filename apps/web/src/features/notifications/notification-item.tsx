import Link from 'next/link';
import { renderMessage, type NotificationDTO } from '@tmt/shared';
import { NOTIFICATION_KIND_LABELS } from '@/lib/labels';
import { useLocale, useT } from '@/lib/i18n';
import { cn } from '@/lib/utils';

/** One notification as a link to what it is about; so a page with typed work asks before it goes. */
export function NotificationItem({
  notification: n,
  time,
  onOpen,
}: {
  notification: NotificationDTO;
  time: string;
  /** Before the page of the link is there. */
  onOpen: () => void;
}) {
  const { locale } = useLocale();
  const t = useT();
  // Stored as a message: shown in the reader's language; older ones keep their English text.
  const title = n.message ? renderMessage(n.message.title, locale) : n.title;
  const body = n.message ? (n.message.body ? renderMessage(n.message.body, locale) : null) : n.body;
  return (
    <Link
      href={n.link}
      onClick={onOpen}
      className={cn(
        'flex w-full flex-col gap-0.5 px-4 py-3 text-left hover:bg-muted',
        !n.read && 'bg-primary/5',
      )}
    >
      <span className="flex items-center gap-2 text-xs text-muted-foreground">
        {!n.read && <span aria-label={t('Unread')} className="size-2 rounded-full bg-primary" />}
        {t(NOTIFICATION_KIND_LABELS[n.kind])} · {time}
      </span>
      <span className={cn('text-sm', !n.read && 'font-semibold')}>{title}</span>
      {body && <span className="text-sm text-muted-foreground">{body}</span>}
    </Link>
  );
}
