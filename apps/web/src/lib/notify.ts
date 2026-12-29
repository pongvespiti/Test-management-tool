import { toast } from 'sonner';
import { translateNow } from '@/lib/i18n';
import { translateApiMessage } from '@/lib/i18n/api-errors';
import { getCurrentLocale } from '@/lib/i18n/current';
import { ApiError } from '@/services/client';

/** Human message for any thrown error (API envelope message when available). */
export function errorMessage(err: unknown): string {
  const message = err instanceof Error ? err.message : 'Something went wrong.';
  // The API words its errors in English; known ones are shown in Thai when the language is Thai.
  return err instanceof ApiError ? translateApiMessage(getCurrentLocale(), message) : message;
}

/** Titles and messages written in the source are English; shown in the chosen language when a Thai text exists. */
export function notifyError(err: unknown, title = 'Something went wrong'): void {
  toast.error(translateNow(title), { description: errorMessage(err), duration: 8000 });
}

export function notifyInfo(message: string, description?: string): void {
  toast.info(translateNow(message), {
    description: description && translateNow(description),
    duration: 2500,
  });
}

export function notifySuccess(message: string, description?: string): void {
  toast.success(translateNow(message), {
    description: description && translateNow(description),
    duration: 3500,
  });
}

/** A refused action the user can fix (already translated by the caller). */
export function notifyWarning(message: string): void {
  toast.warning(message, { duration: 5000 });
}

/**
 * A done action that can be taken back for a short time. One toast per `id`: only the last is
 * offered. `message` and `description` are already translated.
 */
export function notifyUndo(
  id: string,
  message: string,
  onUndo: () => void,
  duration: number,
  description?: string,
): void {
  toast.success(message, {
    id,
    description,
    duration,
    action: { label: translateNow('Undo|result'), onClick: onUndo },
  });
}

export function dismissNotice(id: string): void {
  toast.dismiss(id);
}
