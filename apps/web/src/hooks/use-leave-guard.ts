'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useEffectEvent } from 'react';
import { closeConfirm, confirmAction } from '@/components/common/confirm-host';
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
 * Hands Back and Forward to `ask` before they happen; `ask` gets the way to go on after all.
 * Without the Navigation API (older browsers) they go through as before. A browser also lets them
 * through when the person has not touched the page since it opened or since the last question.
 */
function holdBack(ask: (leave: () => void) => void): () => void {
  const { navigation } = window as Partial<Pick<Window, 'navigation'>>;
  if (!navigation) return () => undefined;
  /** The entry the person agreed to go to. */
  let agreed: string | null = null;
  const onNavigate = (event: NavigateEvent) => {
    const { key, sameDocument } = event.destination;
    // For another document the browser itself asks (`beforeunload`).
    if (event.navigationType !== 'traverse' || !sameDocument) return;
    // The page goes in any case: a question about it must not stay on the next one.
    if (!event.cancelable) return closeConfirm();
    if (key === agreed) {
      agreed = null;
      return;
    }
    event.preventDefault();
    ask(() => {
      agreed = key;
      // Rejects when another navigation comes first: the person sees that one, and Back asks again.
      navigation.traverseTo(key).finished?.catch(() => {
        agreed = null;
      });
    });
  };
  navigation.addEventListener('navigate', onNavigate);
  return () => navigation.removeEventListener('navigate', onNavigate);
}

/**
 * While `active`, leaving the page asks first: a reload or closed tab through the browser; a link
 * of the app, Back and Forward through the confirm dialog.
 */
export function useLeaveGuard(
  active: boolean,
  {
    message,
    onBack,
  }: {
    /** Translated: what happens to the work of this place when the person leaves. */
    message: string;
    /** Runs in place of the question on Back and Forward, for a panel that closes instead. */
    onBack?: () => void;
  },
): void {
  const router = useRouter();
  const ask = useEffectEvent((leave: () => void) =>
    confirmAction({
      title: translateNow('Leave this page?'),
      message,
      confirmLabel: translateNow('Leave page'),
      cancelLabel: translateNow('Stay on page'),
      onConfirm: leave,
    }),
  );
  const askBack = useEffectEvent((leave: () => void) => (onBack ? onBack() : ask(leave)));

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
      ask(() => router.push(`${url.pathname}${url.search}${url.hash}`));
    };
    const letGo = holdBack((leave) => askBack(leave));
    window.addEventListener('beforeunload', onUnload);
    // Before React hears of the click.
    document.addEventListener('click', onClick, true);
    return () => {
      letGo();
      window.removeEventListener('beforeunload', onUnload);
      document.removeEventListener('click', onClick, true);
    };
  }, [active, router]);
}
