import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { z } from 'zod';
import type { changePasswordSchema, loginSchema, MeDTO, PreferencesInput } from '@tmt/shared';
import { api, ApiError, buildUrl } from './client';
import { qk } from './keys';

export type LoginBody = z.input<typeof loginSchema>;
export type ChangePasswordBody = z.input<typeof changePasswordSchema>;

/** Current user; resolves to `null` when not logged in (401). */
export function useMe() {
  return useQuery({
    queryKey: qk.me,
    queryFn: async (): Promise<MeDTO | null> => {
      try {
        return await api.get<MeDTO>('/auth/me', undefined, { skipAuthRedirect: true });
      } catch (err) {
        if (err instanceof ApiError && err.status === 401) return null;
        throw err;
      }
    },
    staleTime: 60_000,
    retry: false,
  });
}

/** The id of the person the session belongs to right now (401 when nobody is signed in). */
export async function fetchSessionUserId(): Promise<number> {
  const me = await api.get<MeDTO>('/auth/me', undefined, { skipAuthRedirect: true });
  return me.user.id;
}

export function useLogin() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: LoginBody) =>
      api.post<MeDTO>('/auth/login', body, { skipAuthRedirect: true }),
    onSuccess: (me) => {
      qc.clear();
      qc.setQueryData(qk.me, me);
    },
  });
}

export function useLogout() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => api.post<void>('/auth/logout', undefined, { skipAuthRedirect: true }),
    onSettled: () => {
      qc.clear();
      qc.setQueryData(qk.me, null);
    },
  });
}

export function useChangePassword() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: ChangePasswordBody) => api.post<void>('/auth/change-password', body),
    onSuccess: () => qc.invalidateQueries({ queryKey: qk.me }),
  });
}

export function useHealth() {
  return useQuery({
    queryKey: qk.health,
    queryFn: () =>
      api.get<{ status: string; db: string; version: string }>('/api/health', undefined, {
        skipAuthRedirect: true,
      }),
    staleTime: 60_000,
  });
}

/** URL of the caller's signature picture (`v` busts the browser cache after a change). */
export function mySignatureUrl(v: number): string {
  return buildUrl('/auth/me/signature', { v: String(v) });
}

/** Saves (data URL) or removes (null) the caller's signature. */
export function useSaveSignature() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (image: string | null) =>
      image === null
        ? api.delete('/auth/me/signature')
        : api.put<void>('/auth/me/signature', { image }),
    onSuccess: () => qc.invalidateQueries({ queryKey: qk.me }),
  });
}

/** Saves the caller's own preferences (e.g. the Device under test view; null = project default). */
export function useSavePreferences() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: PreferencesInput) => api.put<void>('/auth/me/preferences', body),
    onSuccess: () => qc.invalidateQueries({ queryKey: qk.me }),
  });
}
