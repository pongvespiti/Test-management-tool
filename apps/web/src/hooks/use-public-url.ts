'use client';

import { useCallback } from 'react';
import { useOptions } from '@/services/options';

/**
 * Turns a page path into the full address a phone can open (used by QR stickers). The server's
 * PUBLIC_URL wins; without it the address this page was opened at is used.
 */
export function usePublicUrl(): (path: string) => string {
  const publicUrl = useOptions().data?.publicUrl;
  return useCallback(
    (path: string) => `${publicUrl ?? window.location.origin}${path}`,
    [publicUrl],
  );
}
