import { useState } from 'react';
import { Plus } from 'lucide-react';
import { DataTable, type ColumnDef } from '@/components/data-display/DataTable';
import { StatusBadge } from '@/components/data-display/StatusBadge';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { paymentService } from '@/services';
import { useUIStore } from '@/stores/useUIStore';
import type { Invoice, RefundRecord } from '@/types';
import { formatDateTime, formatINR } from '@/utils/format';

interface RefundManagementTabProps {
  refunds: RefundRecord[];
  invoices: Invoice[];
  loading: boolean;
  onReload: () => void;
}

export function RefundManagementTab({
  refunds,
  invoices,
  loading,
  onReload,
}: RefundManagementTabProps) {
  const addToast = useUIStore((s) => s.addToast);

  const [createOpen, setCreateOpen] = useState(false);
  const [selectedInvNum, setSelectedInvNum] = useState('');
  const [refundAmount, setRefundAmount] = useState('');
  const [refundMethod, setRefundMethod] = useState('UPI (Manual Return)');
  const [managerNote, setManagerNote] = useState('');
  const [formError, setFormError] = useState<string | null>(null);

  const [completeTarget, setCompleteTarget] = useState<RefundRecord | null>(null);
  const [externalRef, setExternalRef] = useState('');
  const [completeNote, setCompleteNote] = useState('');

  const eligibleInvoices = invoices.filter((inv) => (inv.amountPaid ?? 0) > 0);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    const inv = eligibleInvoices.find((i) => i.invoiceNumber === selectedInvNum);
    if (!inv) {
      setFormError('Select an invoice with collected payment.');
      return;
    }
    try {
      await paymentService.createRefundRecord({
        invoiceNumber: inv.invoiceNumber,
        orderNumber: inv.orderNumber,
        refundAmount: Number(refundAmount) || 0,
        method: refundMethod,
        managerNote,
      });
      addToast({ title: `Refund record created for ${inv.invoiceNumber}`, variant: 'success' });
      setCreateOpen(false);
      onReload();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Unable to create refund.');
    }
  };

  const handleCompleteRefund = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!completeTarget) return;
    try {
      await paymentService.updateRefundStatus(
        completeTarget.id,
        'refund-completed',
        externalRef,
        completeNote
      );
      addToast({
        title: `Refund marked completed (${completeTarget.invoiceNumber})`,
        variant: 'success',
      });
      setCompleteTarget(null);
      setExternalRef('');
      setCompleteNote('');
      onReload();
    } catch (err) {
      addToast({
        title: 'Cannot complete refund',
        description: err instanceof Error ? err.message : 'Error updating refund.',
        variant: 'error',
      });
    }
  };

  const columns: ColumnDef<RefundRecord>[] = [
    { key: 'inv', header: 'Invoice #', cell: (r) => <span className="font-semibold">{r.invoiceNumber}</span> },
    { key: 'ord', header: 'Order #', cell: (r) => <span className="text-xs text-[#57534E]">{r.orderNumber}</span> },
    { key: 'cust', header: 'Customer', cell: (r) => <span className="font-medium">{r.customerName}</span> },
    { key: 'amt', header: 'Refund Amount', cell: (r) => <span className="font-semibold tabular-nums">{formatINR(r.refundAmount, true)}</span> },
    { key: 'method', header: 'Method', cell: (r) => <span className="text-xs">{r.method}</span> },
    {
      key: 'ref',
      header: 'External Ref',
      cell: (r) => <span className="font-mono text-xs">{r.refundReference ?? '—'}</span>,
    },
    { key: 'status', header: 'Status', cell: (r) => <StatusBadge status={r.status} /> },
    { key: 'date', header: 'Created', cell: (r) => <span className="text-xs text-[#78716C]">{formatDateTime(r.createdAt)}</span> },
    {
      key: 'action',
      header: 'Action',
      cell: (r) =>
        r.status === 'refund-required' || r.status === 'refund-pending' ? (
          <Button
            size="sm"
            variant="outline"
            onClick={() => {
              setCompleteTarget(r);
              setExternalRef('');
              setCompleteNote('');
            }}
          >
            Mark Completed
          </Button>
        ) : (
          <span className="text-xs text-[#78716C]">Immutable</span>
        ),
    },
  ];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs text-[#57534E]">
          Original payment transactions are never deleted. Refunds are marked completed only after external payout confirmation.
        </p>
        <Button
          size="sm"
          onClick={() => {
            setSelectedInvNum(eligibleInvoices[0]?.invoiceNumber ?? '');
            setRefundAmount(String(eligibleInvoices[0]?.amountPaid ?? ''));
            setManagerNote('');
            setFormError(null);
            setCreateOpen(true);
          }}
        >
          <Plus className="h-4 w-4" />
          Record Refund Request
        </Button>
      </div>

      <DataTable
        data={refunds}
        columns={columns}
        keyExtractor={(r) => r.id}
        loading={loading}
        emptyTitle="No refund records"
        emptyDescription="Refund requests for cancelled or adjusted paid invoices will appear here."
      />

      {/* Create Refund Request */}
      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Record Refund Request</DialogTitle>
            <DialogDescription>
              Track a required refund without altering original payment history.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleCreate} className="space-y-3">
            {formError && (
              <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800">
                {formError}
              </p>
            )}
            <div>
              <label className="mb-1 block text-xs font-medium text-[#57534E]">Invoice</label>
              <select
                value={selectedInvNum}
                onChange={(e) => {
                  setSelectedInvNum(e.target.value);
                  const inv = eligibleInvoices.find((i) => i.invoiceNumber === e.target.value);
                  if (inv) setRefundAmount(String(inv.amountPaid ?? 0));
                }}
                className="h-9 w-full rounded-lg border border-[#D6D3D1] bg-white px-3 text-sm"
              >
                {eligibleInvoices.map((inv) => (
                  <option key={inv.id} value={inv.invoiceNumber}>
                    {inv.invoiceNumber} — {inv.customerName} (Collected: {formatINR(inv.amountPaid ?? 0, true)})
                  </option>
                ))}
              </select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-[#57534E]">Refund Amount (₹)</label>
                <Input
                  type="number"
                  step="0.01"
                  min={0.01}
                  value={refundAmount}
                  onChange={(e) => setRefundAmount(e.target.value)}
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-[#57534E]">Refund Method</label>
                <Input value={refundMethod} onChange={(e) => setRefundMethod(e.target.value)} />
              </div>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-[#57534E]">Manager Note</label>
              <Input
                value={managerNote}
                onChange={(e) => setManagerNote(e.target.value)}
                placeholder="Reason for refund..."
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="outline" onClick={() => setCreateOpen(false)}>
                Cancel
              </Button>
              <Button type="submit">Create Refund Record</Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* Complete Refund Dialog */}
      <Dialog open={!!completeTarget} onOpenChange={(o) => !o && setCompleteTarget(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Confirm External Refund Completed</DialogTitle>
            <DialogDescription>
              Confirm that {completeTarget ? formatINR(completeTarget.refundAmount, true) : ''} was refunded outside this app for {completeTarget?.invoiceNumber}.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleCompleteRefund} className="space-y-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-[#57534E]">
                External Refund Reference *
              </label>
              <Input
                required
                value={externalRef}
                onChange={(e) => setExternalRef(e.target.value)}
                placeholder="e.g. UPI-REF-991122"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-[#57534E]">Note (Optional)</label>
              <Input
                value={completeNote}
                onChange={(e) => setCompleteNote(e.target.value)}
                placeholder="Payout confirmation note..."
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="outline" onClick={() => setCompleteTarget(null)}>
                Cancel
              </Button>
              <Button type="submit">Mark Refund Completed</Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
