// Direct UPI payments: guests pay the host's own UPI, so Myslotmate never
// holds the money. We only see what each side says, and decide when they
// disagree. Rules live in the backend, internal/service/booking_upi_refund.go.

import { apiFetch } from './client';

export type UpiPaymentStatus =
  | 'claimed' // guest says paid, host hasn't answered
  | 'not_received' // host didn't find it
  | 'refund_due' // host has to send it back
  | 'refund_sent' // host says it's sent; the guest is checking
  | 'refund_disputed' // they disagree: ours to decide
  | 'refunded'
  | 'cancelled'; // we decided nothing has to go back

export interface UpiPayment {
  booking_id: string;
  status: UpiPaymentStatus;
  event_id: string;
  event_title: string;
  occurrence_date: string;
  quantity: number;
  amount_cents: number;
  upi_id: string;
  payee_name: string;
  reference: string | null;
  claimed_at: string | null;
  answered_at: string | null;
  refund_due_at: string | null;
  refund_reference: string | null;
  refund_sent_at: string | null;
  dispute_by: 'host' | 'guest' | null;
  /** Set while this needs our team: a dispute, or somebody took too long. */
  alerted_at: string | null;
  team_note: string | null;
  team_by: string | null;
  team_at: string | null;
  updated_at: string;
  host_id: string;
  host_name: string;
  host_phone: string | null;
  host_email: string | null;
  guest_name: string;
  guest_phone: string | null;
  guest_email: string | null;
  /** An overdue refund stops this host's new UPI bookings. */
  host_paused: boolean;
}

/** What we decide: the host must refund, the guest has it, or nothing is owed. */
export type UpiOutcome = 'refund_due' | 'refunded' | 'no_refund';

export const listUpiPayments = () => apiFetch<UpiPayment[]>('/admin/upi-payments');

export const decideUpiPayment = (bookingId: string, outcome: UpiOutcome, note: string) =>
  apiFetch<null>(`/admin/upi-payments/${bookingId}/decision`, {
    method: 'POST',
    body: { outcome, note },
  });
