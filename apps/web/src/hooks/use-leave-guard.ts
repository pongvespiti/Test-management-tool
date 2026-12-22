'use client';

import { useRouter } from 'next/navigation';
import { useEffect } from 'react';
import { confirmAction } from '@/components/common/confirm-host';
import { translateNow } from '@/lib/i18n';

/** The link a plain left click would follow in this tab; null for every other click. */
function followedLink(event: MouseEvent): URL | null {
  if (event.defaultPrevented || event.button !== 0) return null;
  if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return null;
  const link = (event.target as Element).closest?.<HTMLAnchorElement>('a[href]');
  if (!link || (link.target && link.target !== '_self') || link.hasAttribute('download'))
    return null;
  const url = new URL(link.href, window.location.href);
  if (url.origin !== window.location.origin) return null;
  const { pathname, search } = window.location;
  return url.pathname === pathname && url.search === search ? null : url;
}

/**
 * While `active`, leaving the page asks first: a reload or closed tab through the browser, a link of
 * the app through the confirm dialog. The back button cannot be held back.
 */
export function useLeaveGuard(active: boolean): void {
  const router = useRouter();
  useEffect(() => {
    if (!active) return;
    const onUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = '';
    };
    const onClick = (event: MouseEvent) => {
      const url = followedLink(event);
      if (!url) return;
      // A Next.js link does not navigate when the click is already handled.
      event.preventDefault();
      confirmAction({
        title: translateNow('Leave this page?'),
        message: translateNow(
          'Your changes are not saved. This browser keeps them until you save or cancel them.',
        ),
        confirmLabel: translateNow('Leave page'),
        cancelLabel: translateNow('Stay on page'),
        onConfirm: () => router.push(`${url.pathname}${url.search}${url.hash}`),
      });
    };
    window.addEventListener('beforeunload', onUnload);
    // Before React hears of the click.
    document.addEventListener('click', onClick, true);
    return () => {
      window.removeEventListener('beforeunload', onUnload);
      document.removeEventListener('click', onClick, true);
    };
  }, [active, router]);
}
