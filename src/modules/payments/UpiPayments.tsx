import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Inbox, Loader2 } from 'lucide-react';
import { Card } from '../../components/ui/Card';
import { Badge, type BadgeColor } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Modal } from '../../components/ui/Modal';
import {
  decideUpiPayment,
  listUpiPayments,
  type UpiOutcome,
  type UpiPayment,
  type UpiPaymentStatus,
} from '../../api/upiPayments';
import { formatISTDateTime } from '../../lib/datetime';
import { toast } from '../../lib/toast';

/**
 * Payments guests make straight to a host's UPI. Hosts and guests settle these
 * between themselves; this is where our team steps in when a host doesn't
 * answer, a refund is late, or the two disagree.
 */

const needsUs = (p: UpiPayment) => Boolean(p.alerted_at);

const TABS: { label: string; empty: string; match: (p: UpiPayment) => boolean }[] = [
  { label: 'Needs us', empty: 'Nothing needs you right now', match: needsUs },
  {
    label: 'Waiting for host',
    empty: 'No payments waiting for a host',
    match: (p) => p.status === 'claimed',
  },
  {
    label: 'Refunds',
    empty: 'No refunds in progress',
    match: (p) => ['refund_due', 'refund_sent', 'refund_disputed'].includes(p.status),
  },
  { label: 'Not found', empty: 'No payments a host couldn’t find', match: (p) => p.status === 'not_received' },
  {
    label: 'Closed',
    empty: 'Nothing closed in the last 60 days',
    match: (p) => p.status === 'refunded' || p.status === 'cancelled',
  },
];

const STATUS: Record<UpiPaymentStatus, { label: string; color: BadgeColor }> = {
  claimed: { label: 'Waiting for host', color: 'amber' },
  not_received: { label: 'Not found', color: 'slate' },
  refund_due: { label: 'Refund due', color: 'amber' },
  refund_sent: { label: 'Refund sent', color: 'blue' },
  refund_disputed: { label: 'Disagreement', color: 'rose' },
  refunded: { label: 'Refunded', color: 'green' },
  cancelled: { label: 'No refund owed', color: 'slate' },
};

const OUTCOMES: Record<UpiOutcome, { label: string; effect: (p: UpiPayment) => string; from: UpiPaymentStatus[] }> = {
  refund_due: {
    label: 'Host must refund',
    effect: (p) => `${p.host_name} gets 3 days to send it. After that, their new UPI bookings pause.`,
    from: ['refund_disputed', 'not_received', 'refund_sent', 'refunded'],
  },
  refunded: {
    label: 'Guest has the money',
    effect: () => 'This closes the refund. The guest sees it as refunded.',
    from: ['refund_disputed', 'refund_due', 'refund_sent'],
  },
  no_refund: {
    label: 'Nothing to refund',
    effect: () => 'This closes it without a refund. The guest is told we found no payment to return.',
    from: ['refund_disputed', 'refund_due'],
  },
};

const rupees = (cents: number) =>
  `₹${(cents / 100).toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;

/** What happened, in one line. */
const story = (p: UpiPayment): string => {
  const host = p.host_name || 'The host';
  const guest = p.guest_name || 'The guest';
  switch (p.status) {
    case 'claimed':
      return needsUs(p)
        ? `${host} hasn't answered for over 12 hours. Call them; the guest has no ticket yet.`
        : `${guest} says they paid. ${host} has 12 hours to confirm.`;
    case 'not_received':
      return `${host} didn't find this payment, so the seat was released.`;
    case 'refund_due':
      return needsUs(p)
        ? `${host} hasn't sent this refund for over 3 days.`
        : `${host} has 3 days to send the money back.`;
    case 'refund_sent':
      return `${host} says it's sent. ${guest} has 7 days to say it didn't arrive.`;
    case 'refund_disputed':
      return p.dispute_by === 'host'
        ? `${host} says this money never arrived. Ask ${guest} for a payment screenshot.`
        : `${guest} says the refund didn't arrive. Ask ${host} for a refund screenshot.`;
    case 'refunded':
      return `${guest} has the money back.`;
    default:
      return 'We found no payment to return.';
  }
};

function Person({ role, name, phone, email, to }: { role: string; name: string; phone: string | null; email: string | null; to?: string }) {
  return (
    <div className="min-w-0">
      <dt className="text-xs text-slate-400">{role}</dt>
      <dd className="truncate text-sm text-slate-800">
        {to ? (
          <Link to={to} className="hover:underline">
            {name || role}
          </Link>
        ) : (
          name || role
        )}
      </dd>
      <dd className="truncate text-xs text-slate-500">
        {phone && (
          <a href={`tel:${phone}`} className="hover:underline">
            {phone}
          </a>
        )}
        {phone && email && ' · '}
        {email && (
          <a href={`mailto:${email}`} className="hover:underline">
            {email}
          </a>
        )}
      </dd>
    </div>
  );
}

function Ref({ label, value, at }: { label: string; value: string | null; at: string | null }) {
  return (
    <div className="min-w-0">
      <dt className="text-xs text-slate-400">{label}</dt>
      <dd className="truncate text-sm tracking-wide text-slate-800">{value ?? '—'}</dd>
      {at && <dd className="text-xs text-slate-500">{formatISTDateTime(at)}</dd>}
    </div>
  );
}

export function UpiPayments() {
  const [tab, setTab] = useState(0);
  const [payments, setPayments] = useState<UpiPayment[] | null>(null);
  const [failed, setFailed] = useState<string | null>(null);
  const [deciding, setDeciding] = useState<{ p: UpiPayment; outcome: UpiOutcome } | null>(null);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback(
    () =>
      listUpiPayments()
        .then((list) => {
          setPayments(list ?? []);
          setFailed(null);
        })
        .catch((err: unknown) =>
          setFailed(err instanceof Error ? err.message : 'Could not load UPI payments'),
        ),
    [],
  );

  useEffect(() => {
    void load();
  }, [load]);

  const close = useCallback(() => {
    setDeciding(null);
    setNote('');
  }, []);

  const decide = async () => {
    if (!deciding) return;
    setBusy(true);
    try {
      await decideUpiPayment(deciding.p.booking_id, deciding.outcome, note);
      toast.success('Decision saved');
      close();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not save that decision');
    } finally {
      setBusy(false);
      void load();
    }
  };

  const shown = (payments ?? []).filter(TABS[tab].match);

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-semibold text-slate-900">UPI payments</h1>
        <p className="mt-1 text-sm text-slate-500">
          Guests pay these to the host&apos;s own UPI, so we never hold the money. Step in when a host
          doesn&apos;t answer, a refund is late, or the two disagree.
        </p>
      </div>

      <div className="flex gap-2 overflow-x-auto">
        {TABS.map((t, i) => {
          const count = (payments ?? []).filter(t.match).length;
          return (
            <button
              key={t.label}
              type="button"
              aria-pressed={tab === i}
              onClick={() => setTab(i)}
              className={`shrink-0 rounded-full px-4 py-1.5 text-sm font-medium transition ${
                tab === i
                  ? 'bg-[#0094CA] text-white'
                  : 'border border-slate-200 bg-white text-slate-600 hover:border-slate-300'
              }`}
            >
              {t.label}
              {count > 0 && ` ${count}`}
            </button>
          );
        })}
      </div>

      {failed ? (
        <Card>
          <div className="px-6 py-16 text-center">
            <p className="text-sm font-medium text-slate-700">{failed}</p>
            <Button type="button" className="mt-4" onClick={() => void load()}>
              Try again
            </Button>
          </div>
        </Card>
      ) : payments === null ? (
        <div className="flex justify-center py-16">
          <Loader2 className="h-6 w-6 animate-spin text-[#0094CA]" />
        </div>
      ) : shown.length === 0 ? (
        <Card>
          <div className="px-6 py-16 text-center">
            <Inbox className="mx-auto mb-3 h-8 w-8 text-slate-300" />
            <p className="text-sm font-medium text-slate-700">{TABS[tab].empty}</p>
          </div>
        </Card>
      ) : (
        <ul className="space-y-3">
          {shown.map((p) => (
            <li key={p.booking_id}>
              <Card>
                <div className="p-5">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="font-semibold text-slate-900">
                        {rupees(p.amount_cents)} · {p.event_title}
                      </p>
                      <p className="mt-0.5 text-sm text-slate-500">
                        {formatISTDateTime(p.occurrence_date)} · {p.quantity}{' '}
                        {p.quantity === 1 ? 'ticket' : 'tickets'}
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {p.host_paused && <Badge color="rose">Host paused</Badge>}
                      <Badge color={STATUS[p.status].color} className="normal-case">
                        {STATUS[p.status].label}
                      </Badge>
                    </div>
                  </div>

                  <p className="mt-3 text-sm text-slate-700">{story(p)}</p>

                  <dl className="mt-4 grid gap-x-6 gap-y-3 border-t border-slate-100 pt-4 sm:grid-cols-2 lg:grid-cols-4">
                    <Person role="Host" name={p.host_name} phone={p.host_phone} email={p.host_email} to={`/hosts/${p.host_id}`} />
                    <Person role="Guest" name={p.guest_name} phone={p.guest_phone} email={p.guest_email} />
                    <Ref label={`Payment to ${p.upi_id}`} value={p.reference} at={p.claimed_at} />
                    {p.refund_due_at && <Ref label="Host's refund" value={p.refund_reference} at={p.refund_sent_at} />}
                  </dl>

                  {p.team_note && (
                    <p className="mt-4 rounded-lg bg-slate-50 px-3 py-2 text-sm text-slate-700">
                      {p.team_note}
                      <span className="mt-0.5 block text-xs text-slate-400">
                        {p.team_by}
                        {p.team_at && ` · ${formatISTDateTime(p.team_at)}`}
                      </span>
                    </p>
                  )}

                  <div className="mt-4 flex flex-wrap gap-2 empty:hidden">
                    {(Object.keys(OUTCOMES) as UpiOutcome[])
                      .filter((o) => OUTCOMES[o].from.includes(p.status))
                      .map((o) => (
                        <Button key={o} type="button" size="sm" onClick={() => setDeciding({ p, outcome: o })}>
                          {OUTCOMES[o].label}
                        </Button>
                      ))}
                  </div>
                </div>
              </Card>
            </li>
          ))}
        </ul>
      )}

      <Modal
        isOpen={deciding !== null}
        onClose={close}
        title={deciding ? OUTCOMES[deciding.outcome].label : ''}
        maxWidth="md"
      >
        {deciding && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void decide();
            }}
          >
            <p className="text-sm text-slate-700">
              {rupees(deciding.p.amount_cents)} from {deciding.p.guest_name || 'the guest'} for{' '}
              {deciding.p.event_title}. {OUTCOMES[deciding.outcome].effect(deciding.p)}
            </p>
            <label className="mt-4 block text-xs font-semibold text-slate-600">
              What did you check?
              <textarea
                required
                autoFocus
                maxLength={1000}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="e.g. Guest sent a bank statement showing the payment."
                className="mt-1 min-h-[88px] w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-normal text-slate-900"
              />
            </label>
            <p className="mt-1 text-xs text-slate-400">Only our team sees this note.</p>
            <div className="mt-5 flex justify-end gap-2">
              <Button type="button" variant="ghost" onClick={close}>
                Back
              </Button>
              <Button type="submit" variant="primary" isLoading={busy} disabled={!note.trim()}>
                {OUTCOMES[deciding.outcome].label}
              </Button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
}
