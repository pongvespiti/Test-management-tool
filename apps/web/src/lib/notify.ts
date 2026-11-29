import { toast } from 'sonner';
import { translateNow } from '@/lib/i18n';
import { ApiError } from '@/services/client';

/** Human message for any thrown error (API envelope message when available). */
export function errorMessage(err: unknown): string {
  if (err instanceof ApiError) return err.message;
  if (err instanceof Error) return err.message;
  return 'Something went wrong.';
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
