import { useState } from 'react';
import { X, CheckCircle2, XCircle, IndianRupee, ExternalLink } from 'lucide-react';
import { StatusBadge } from '@/components/data-display/StatusBadge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { expenseService } from '@/services';
import { useUIStore } from '@/stores/useUIStore';
import type { Expense, ExpenseStatus } from '@/types';
import { formatDateTime, formatINR } from '@/utils/format';

interface ExpenseDetailDrawerProps {
  expense: Expense | null;
  onClose: () => void;
  onEdit: () => void;
  onChanged: () => void;
}

export function ExpenseDetailDrawer({
  expense,
  onClose,
  onEdit,
  onChanged,
}: ExpenseDetailDrawerProps) {
  const addToast = useUIStore((s) => s.addToast);
  const [payRef, setPayRef] = useState('');
  const [note, setNote] = useState('');
  const [error, setError] = useState<string | null>(null);

  if (!expense) return null;
  const status: ExpenseStatus = expense.status ?? 'paid';

  const handleTransition = async (next: ExpenseStatus) => {
    setError(null);
    try {
      await expenseService.transitionExpenseStatus(expense.id, next, {
        actor: 'Rajeshwar Rao',
        note: note.trim() || undefined,
        referenceNumber: payRef.trim() || expense.referenceNumber,
        idempotencyKey: next === 'paid' ? `exp-pay-${expense.id}` : undefined,
      });
      addToast({ title: `Expense marked ${next}`, variant: 'success' });
      setPayRef('');
      setNote('');
      onChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Status update failed.');
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/40" onClick={onClose}>
      <div
        role="dialog"
        aria-label={`Expense Details — ${expense.title}`}
        className="h-full w-full max-w-xl overflow-y-auto bg-white p-6 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 border-b border-[#E7E5E4] pb-4">
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-lg font-bold text-[#1C1917]">{expense.title}</h2>
              <StatusBadge status={status} />
            </div>
            <p className="mt-1 text-xs text-[#78716C]">
              ID: {expense.id} • {expense.category} • {expense.date}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close drawer"
            className="rounded-lg p-1.5 text-[#78716C] hover:bg-[#F5F5F4]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {error && (
          <p className="mt-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800">
            {error}
          </p>
        )}

        <div className="mt-4 grid grid-cols-2 gap-3 rounded-xl border border-[#E7E5E4] bg-[#FAF8F5] p-4 text-xs">
          <div>
            <p className="text-[#78716C]">Amount</p>
            <p className="mt-0.5 text-lg font-bold tabular-nums text-[#1C1917]">
              {formatINR(expense.amount)}
            </p>
          </div>
          <div>
            <p className="text-[#78716C]">Payment Method</p>
            <p className="mt-0.5 font-semibold text-[#1C1917]">{expense.paymentMode}</p>
          </div>
          <div>
            <p className="text-[#78716C]">Vendor / Payee</p>
            <p className="mt-0.5 font-medium text-[#1C1917]">{expense.vendor || '—'}</p>
          </div>
          <div>
            <p className="text-[#78716C]">Reference #</p>
            <p className="mt-0.5 font-mono text-[#1C1917]">{expense.referenceNumber || '—'}</p>
          </div>
          <div>
            <p className="text-[#78716C]">Recorded By</p>
            <p className="mt-0.5 text-[#1C1917]">{expense.recordedBy}</p>
          </div>
          {expense.paidAt && (
            <div>
              <p className="text-[#78716C]">Paid Timestamp</p>
              <p className="mt-0.5 text-[#1C1917]">{formatDateTime(expense.paidAt)}</p>
            </div>
          )}
          {expense.notes && (
            <div className="col-span-2">
              <p className="text-[#78716C]">Notes</p>
              <p className="mt-0.5 text-[#1C1917]">{expense.notes}</p>
            </div>
          )}
          {expense.attachmentUrl && (
            <div className="col-span-2">
              <a
                href={expense.attachmentUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 font-medium text-[#9A3412] underline"
              >
                View Attachment <ExternalLink className="h-3 w-3" />
              </a>
            </div>
          )}
        </div>

        {(status === 'draft' || status === 'pending' || status === 'approved') && (
          <div className="mt-4 space-y-2 rounded-xl border border-[#E7E5E4] p-4 text-xs">
            <p className="font-semibold text-[#1C1917]">Workflow Actions</p>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <Input
                value={payRef}
                onChange={(e) => setPayRef(e.target.value)}
                placeholder="Payment ref # (optional)"
              />
              <Input
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Transition note (optional)"
              />
            </div>
            <div className="flex flex-wrap gap-2 pt-1">
              {status === 'draft' && (
                <Button size="sm" variant="outline" onClick={() => handleTransition('pending')}>
                  Submit Pending
                </Button>
              )}
              {(status === 'draft' || status === 'pending') && (
                <Button size="sm" onClick={() => handleTransition('approved')}>
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  Approve
                </Button>
              )}
              {status === 'approved' && (
                <Button size="sm" onClick={() => handleTransition('paid')}>
                  <IndianRupee className="h-3.5 w-3.5" />
                  Mark Paid
                </Button>
              )}
              {status !== 'draft' && (
                <Button
                  size="sm"
                  variant="outline"
                  className="text-red-700"
                  onClick={() => handleTransition('rejected')}
                >
                  <XCircle className="h-3.5 w-3.5" />
                  Reject
                </Button>
              )}
              <Button
                size="sm"
                variant="outline"
                onClick={() => handleTransition('cancelled')}
              >
                Cancel Expense
              </Button>
            </div>
          </div>
        )}

        <div className="mt-5">
          <h3 className="text-xs font-semibold uppercase tracking-wide text-[#78716C]">
            Status History
          </h3>
          <div className="mt-2 space-y-2">
            {(expense.statusHistory ?? []).map((h, i) => (
              <div
                key={`${h.status}-${i}`}
                className="flex items-center justify-between rounded-lg border border-[#E7E5E4] px-3 py-2 text-xs"
              >
                <div>
                  <span className="font-semibold capitalize text-[#1C1917]">{h.status}</span>
                  {h.note && <span className="ml-2 text-[#57534E]">• {h.note}</span>}
                  <p className="text-[11px] text-[#78716C]">By {h.actor}</p>
                </div>
                <span className="text-[11px] text-[#78716C]">{formatDateTime(h.timestamp)}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="mt-6 flex justify-end gap-2 border-t border-[#E7E5E4] pt-4">
          <Button size="sm" variant="outline" onClick={onClose}>
            Close
          </Button>
          <Button size="sm" onClick={onEdit}>
            Edit Expense
          </Button>
        </div>
      </div>
    </div>
  );
}
