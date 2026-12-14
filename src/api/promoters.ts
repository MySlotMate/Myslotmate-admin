import { apiFetch } from './client';

/** One promoter with totals (GET /admin/promoters/report). Amounts in paise. */
export interface PromoterRow {
  id: string;
  host_id: string;
  host_name: string;
  user_name: string;
  event_title?: string | null;
  code: string;
  commission_kind: 'percent' | 'flat';
  commission_value: number;
  discount_percent: number;
  is_active: boolean;
  clicks: number;
  bookings: number;
  tickets: number;
  sales_cents: number;
  pending_cents: number;
  earned_cents: number;
  paid_cents: number;
}

export interface PromoterReport {
  promoters: PromoterRow[];
  bookings: { booking_id: string; promoter_id: string; commission_cents: number; status: string }[];
}

/** from/to are YYYY-MM-DD (IST); to is exclusive on the server. */
export function fetchPromoterReport(from: string, to: string): Promise<PromoterReport> {
  const qs = new URLSearchParams();
  if (from) qs.set('from', from);
  if (to) qs.set('to', to);
  return apiFetch<PromoterReport>(`/admin/promoters/report?${qs}`);
}

/**
 * The switch, platform_settings "promoters". host_ids empty = every host;
 * a list limits Promoters to those hosts (the pilot). hosts carries names for
 * this page only; the servers read enabled and host_ids.
 */
export interface PromoterSettings {
  enabled: boolean;
  host_ids: string[];
  hosts: { id: string; name: string }[];
}

export async function fetchPromoterSettings(): Promise<PromoterSettings> {
  const res = await apiFetch<Partial<PromoterSettings>>('/platform-settings/promoters');
  const ids = Array.isArray(res?.host_ids) ? res.host_ids : [];
  const names = new Map((res?.hosts ?? []).map((h) => [h.id, h.name]));
  return { enabled: res?.enabled === true, host_ids: ids, hosts: ids.map((id) => ({ id, name: names.get(id) ?? id })) };
}

export function savePromoterSettings(s: PromoterSettings): Promise<unknown> {
  return apiFetch('/admin/platform-settings/promoters', { method: 'PUT', body: s });
}
