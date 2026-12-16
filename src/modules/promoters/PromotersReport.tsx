import React, { useEffect, useMemo, useState } from 'react';
import { Card } from '../../components/ui/Card';
import { Table } from '../../components/ui/Table';
import { fetchPromoterReport, type PromoterRow } from '../../api/promoters';
import { PromoterSettingsCard } from './PromoterSettingsCard';

const rupees = (cents: number) => `₹${(cents / 100).toLocaleString('en-IN', { maximumFractionDigits: 0 })}`;
/** The day after a YYYY-MM-DD, so the "to" date is included. */
const nextDay = (d: string) => {
  if (!d) return '';
  const t = new Date(`${d}T00:00:00Z`);
  t.setUTCDate(t.getUTCDate() + 1);
  return t.toISOString().slice(0, 10);
};

/** Read-only: every host's promoters, their bookings and commission owed (Promoter links, Phase 1). */
export const PromotersReport: React.FC = () => {
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [hostId, setHostId] = useState('');
  const [rows, setRows] = useState<PromoterRow[] | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    fetchPromoterReport(from, nextDay(to))
      .then((r) => {
        setRows(r.promoters);
        setError('');
      })
      .catch((e: Error) =>
        setError(
          // A 404 means the server doesn't have the report yet, not that the
          // page is broken.
          /not found/i.test(e.message)
            ? "The promoters report isn't on the server yet. It will show here once the backend update is live."
            : e.message || 'Could not load the promoters report',
        ),
      );
  }, [from, to]);

  const hosts = useMemo(() => {
    const m = new Map<string, string>();
    for (const r of rows ?? []) m.set(r.host_id, r.host_name);
    return [...m].sort((a, b) => a[1].localeCompare(b[1]));
  }, [rows]);
  const shown = (rows ?? []).filter((r) => !hostId || r.host_id === hostId);
  const total = shown.reduce(
    (t, r) => ({
      bookings: t.bookings + r.bookings,
      sales: t.sales + r.sales_cents,
      owed: t.owed + r.earned_cents,
      paid: t.paid + r.paid_cents,
    }),
    { bookings: 0, sales: 0, owed: 0, paid: 0 },
  );
  const inputCls = 'rounded-xl border border-brand-100 bg-white px-3 py-2 text-sm text-ink';

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-display text-2xl font-semibold text-ink">Promoters</h2>
        <p className="mt-1 text-sm text-mist">
          Promoter links and codes hosts give out, the bookings they brought and the commission hosts owe. Hosts pay
          promoters themselves; nothing moves through Myslotmate.
        </p>
      </div>
      <PromoterSettingsCard />
      <Card className="p-6 bg-white/95 space-y-4">
        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
          <select className={inputCls} value={hostId} onChange={(e) => setHostId(e.target.value)} aria-label="Host">
            <option value="">All hosts</option>
            {hosts.map(([id, name]) => (
              <option key={id} value={id}>
                {name}
              </option>
            ))}
          </select>
          <input type="date" className={inputCls} value={from} onChange={(e) => setFrom(e.target.value)} aria-label="From" />
          <span>to</span>
          <input type="date" className={inputCls} value={to} onChange={(e) => setTo(e.target.value)} aria-label="To" />
        </div>

        {error && <div className="rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-600">{error}</div>}
        {rows === null && !error && <p className="text-sm text-slate-400">Loading…</p>}
        {rows && shown.length === 0 && <p className="text-sm text-slate-400">No promoters yet.</p>}
        {shown.length > 0 && (
          <>
            <p className="text-sm font-bold text-ink">
              {total.bookings} bookings · {rupees(total.sales)} sales · {rupees(total.owed)} owed · {rupees(total.paid)}{' '}
              paid
            </p>
            <Table
              headers={['Host', 'Promoter', 'Code', 'Events', 'Commission', 'Clicks', 'Bookings', 'Sales', 'Pending', 'Owed', 'Paid']}
              dense
            >
              {shown.map((r) => (
                <tr key={r.id} className={`border-b border-slate-100 last:border-b-0 ${r.is_active ? '' : 'opacity-50'}`}>
                  <td className="px-4 py-2.5 text-slate-600">{r.host_name}</td>
                  <td className="px-4 py-2.5 font-bold text-ink">{r.user_name || '—'}</td>
                  <td className="px-4 py-2.5 font-mono text-ink">
                    {r.code}
                    {!r.is_active && <span className="block text-[11px] text-slate-400">off</span>}
                  </td>
                  <td className="px-4 py-2.5 text-slate-600">{r.event_title ?? 'All'}</td>
                  <td className="px-4 py-2.5 text-slate-600">
                    {r.commission_kind === 'percent' ? `${r.commission_value}%` : `${rupees(r.commission_value)}/ticket`}
                  </td>
                  <td className="px-4 py-2.5 text-ink">{r.clicks}</td>
                  <td className="px-4 py-2.5 text-ink">{r.bookings}</td>
                  <td className="px-4 py-2.5 text-ink">{rupees(r.sales_cents)}</td>
                  <td className="px-4 py-2.5 text-slate-500">{rupees(r.pending_cents)}</td>
                  <td className="px-4 py-2.5 font-bold text-ink">{rupees(r.earned_cents)}</td>
                  <td className="px-4 py-2.5 text-slate-500">{rupees(r.paid_cents)}</td>
                </tr>
              ))}
            </Table>
          </>
        )}
      </Card>
    </div>
  );
};
