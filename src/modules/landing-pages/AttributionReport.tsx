import React, { useEffect, useState } from 'react';
import { Card } from '../../components/ui/Card';
import { Table } from '../../components/ui/Table';
import { fetchAttribution, type AttributionRow } from '../../api/landingPages';

const rupees = (cents: number) => `₹${(cents / 100).toLocaleString('en-IN', { maximumFractionDigits: 0 })}`;
const dash = (s: string) => s || '—';

/** Bookings, tickets and revenue per campaign / ad set / ad, from the UTM tags of the guest's ad click. */
export const AttributionReport: React.FC = () => {
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [rows, setRows] = useState<AttributionRow[] | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    fetchAttribution(from, to)
      .then((r) => {
        setRows(r);
        setError('');
      })
      .catch((e: Error) => setError(e.message || 'Could not load the ad report'));
  }, [from, to]);

  const total = (rows ?? []).reduce(
    (t, r) => ({ bookings: t.bookings + r.bookings, tickets: t.tickets + r.tickets, revenue: t.revenue + r.revenue_cents }),
    { bookings: 0, tickets: 0, revenue: 0 },
  );
  const dateCls = 'rounded-xl border border-brand-100 bg-white px-3 py-2 text-sm text-ink';

  return (
    <Card className="p-6 bg-white/95 space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h4 className="font-display text-lg font-semibold text-ink">Ad results</h4>
          <p className="mt-1 text-xs text-mist">
            Bookings from ad links (UTM tags), counted for 30 days after the click. Revenue is the booking value of
            confirmed bookings. Bookings made in the mobile app are not tracked.
          </p>
        </div>
        <div className="flex items-center gap-2 text-xs text-slate-500">
          <input type="date" className={dateCls} value={from} onChange={(e) => setFrom(e.target.value)} aria-label="From" />
          <span>to</span>
          <input type="date" className={dateCls} value={to} onChange={(e) => setTo(e.target.value)} aria-label="To" />
        </div>
      </div>

      {error && <div className="rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-600">{error}</div>}
      {rows === null && !error && <p className="text-sm text-slate-400">Loading…</p>}
      {rows?.length === 0 && <p className="text-sm text-slate-400">No bookings from ad links yet.</p>}
      {rows && rows.length > 0 && (
        <>
          <p className="text-sm font-bold text-ink">
            {total.bookings} bookings · {total.tickets} tickets · {rupees(total.revenue)}
          </p>
          <Table headers={['Source', 'Campaign', 'Ad set', 'Ad', 'Bookings', 'Tickets', 'Revenue', 'Cancelled']} dense>
            {rows.map((r, i) => (
              <tr key={i} className="border-b border-slate-100 last:border-b-0">
                <td className="px-4 py-2.5 text-slate-600">
                  {dash(r.utm_source)}
                  {r.utm_medium && <span className="block text-[11px] text-slate-400">{r.utm_medium}</span>}
                </td>
                <td className="px-4 py-2.5 font-bold text-ink">{dash(r.utm_campaign)}</td>
                <td className="px-4 py-2.5 text-slate-600">{dash(r.utm_term)}</td>
                <td className="px-4 py-2.5 text-slate-600">{dash(r.utm_content)}</td>
                <td className="px-4 py-2.5 text-ink">{r.bookings}</td>
                <td className="px-4 py-2.5 text-ink">{r.tickets}</td>
                <td className="px-4 py-2.5 font-bold text-ink">{rupees(r.revenue_cents)}</td>
                <td className="px-4 py-2.5 text-slate-500">{r.cancelled}</td>
              </tr>
            ))}
          </Table>
        </>
      )}
    </Card>
  );
};
