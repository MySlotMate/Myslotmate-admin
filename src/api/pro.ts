import { apiFetch } from './client';

/**
 * Who Pro is open to, platform_settings "pro". The servers read mode and
 * host_ids; hosts carries names for this page only.
 */
export type ProMode = 'off' | 'pilot' | 'all';

export interface ProSettings {
  mode: ProMode;
  hosts: { id: string; name: string }[];
}

export async function fetchProSettings(): Promise<ProSettings> {
  const res = await apiFetch<{ mode?: ProMode; host_ids?: string[]; hosts?: { id: string; name: string }[] }>(
    '/platform-settings/pro',
  );
  const names = new Map((res?.hosts ?? []).map((h) => [h.id, h.name]));
  return {
    mode: res?.mode === 'pilot' || res?.mode === 'all' ? res.mode : 'off',
    hosts: (res?.host_ids ?? []).map((id) => ({ id, name: names.get(id) ?? id })),
  };
}

export function saveProSettings(s: ProSettings): Promise<unknown> {
  return apiFetch('/admin/platform-settings/pro', {
    method: 'PUT',
    body: { ...s, host_ids: s.hosts.map((h) => h.id) },
  });
}
