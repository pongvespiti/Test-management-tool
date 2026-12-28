'use client';

import { useState } from 'react';
import { useDebouncedCallback } from './use-debounce';
import { useUrlSearchParams } from './use-url-search-params';

const TYPING_PAUSE_MS = 300;

/** Sets and removes (null or '') parameters of the address. */
export function useUrlPatch() {
  const [, setParams] = useUrlSearchParams();
  return (patch: Record<string, string | null>) =>
    setParams((prev) => {
      const next = new URLSearchParams(prev);
      for (const [key, value] of Object.entries(patch)) {
        if (value) next.set(key, value);
        else next.delete(key);
      }
      return next;
    });
}

/**
 * A search box kept in the address: the text is there at once, the address follows after a short
 * pause, and a change of the address (back button, a link) shows in the box. `resets` = parameters
 * that go when the text changes, such as the page of the list.
 */
export function useUrlTextParam(key: string, resets: readonly string[] = []) {
  const [params] = useUrlSearchParams();
  const patch = useUrlPatch();
  const urlText = params.get(key) ?? '';
  const [text, setText] = useState(urlText);
  const [syncedText, setSyncedText] = useState(urlText);
  if (urlText !== syncedText) {
    setSyncedText(urlText);
    if (text.trim() !== urlText) setText(urlText);
  }
  const save = (value: string) =>
    patch({
      ...Object.fromEntries(resets.map((name) => [name, null])),
      [key]: value.trim() || null,
    });
  const commit = useDebouncedCallback(save, TYPING_PAUSE_MS);
  return {
    text,
    set: (value: string) => {
      setText(value);
      commit.run(value);
    },
    clear: () => {
      commit.cancel();
      setText('');
      save('');
    },
  };
}
