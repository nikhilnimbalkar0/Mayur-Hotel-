import { useEffect, useState } from 'react';
import { QrCode, ShieldAlert } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { validateSplitPayment } from '@/features/pos/calculations';
import { paymentService } from '@/services';
import { useHotelSettingsStore } from '@/stores/useHotelSettingsStore';
import { useUIStore } from '@/stores/useUIStore';
import type { Invoice, PosPaymentLeg } from '@/types';
import { cn } from '@/utils/cn';
import { formatINR } from '@/utils/format';

interface RecordPaymentDialogProps {
  invoice: Invoice | null;
  onClose: () => void;
  onSuccess: () => void;
}

export function RecordPaymentDialog({
  invoice,
  onClose,
  onSuccess,
}: RecordPaymentDialogProps) {
  const addToast = useUIStore((s) => s.addToast);
  const settings = useHotelSettingsStore();

  const [mode, setMode] = useState<'cash' | 'upi' | 'card' | 'split'>('cash');
  const [amount, setAmount] = useState('');
  const [upiRef, setUpiRef] = useState('');
  const [splitCash, setSplitCash] = useState('0');
  const [splitUpi, setSplitUpi] = useState('0');
  const [splitCard, setSplitCard] = useState('0');
  const [splitUpiRef, setSplitUpiRef] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const balanceDue = invoice?.balanceDue ?? 0;

  useEffect(() => {
    if (!invoice) return;
    setMode('cash');
    setAmount(String(invoice.balanceDue ?? invoice.totalAmount));
    setUpiRef('');
    setSplitCash(String(invoice.balanceDue ?? invoice.totalAmount));
    setSplitUpi('0');
    setSplitCard('0');
    setSplitUpiRef('');
    setError(null);
  }, [invoice]);

  if (!invoice) return null;

  const splitLegs: PosPaymentLeg[] = [
    { method: 'Cash', amount: Number(splitCash) || 0 },
    { method: 'UPI (Demo)', amount: Number(splitUpi) || 0, reference: splitUpiRef.trim() || undefined },
    { method: 'Card (Demo)', amount: Number(splitCard) || 0 },
  ];
  const splitCheck = validateSplitPayment(balanceDue, splitLegs);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    let legs: PosPaymentLeg[] = [];
    if (mode === 'cash') {
      legs = [{ method: 'Cash', amount: Number(amount) || 0 }];
    } else if (mode === 'card') {
      legs = [{ method: 'Card (Demo)', amount: Number(amount) || 0 }];
    } else if (mode === 'upi') {
      legs = [{ method: 'UPI (Demo)', amount: Number(amount) || 0, reference: upiRef.trim() || undefined }];
    } else {
      if (splitCheck.isOverpaid) {
        setError('Split payment exceeds remaining balance due.');
        return;
      }
      legs = splitLegs.filter((l) => l.amount > 0);
    }

    setSubmitting(true);
    try {
      await paymentService.recordAdditionalPayment(invoice.id, legs);
      addToast({
        title: `Payment recorded for ${invoice.invoiceNumber}`,
        description:
          mode === 'upi' || Number(splitUpi) > 0
            ? 'UPI leg is marked Pending Verification until manually verified.'
            : 'Invoice balance updated.',
        variant: 'success',
      });
      onSuccess();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to record payment.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog open={!!invoice} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Record Payment — {invoice.invoiceNumber}</DialogTitle>
          <DialogDescription>
            Order {invoice.orderNumber} • Remaining Balance Due:{' '}
            <strong className="text-[#1C1917]">{formatINR(balanceDue, true)}</strong>
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-4 gap-1.5">
            {(
              [
                { key: 'cash', label: 'Cash' },
                { key: 'upi', label: 'UPI QR' },
                { key: 'card', label: 'Card' },
                { key: 'split', label: 'Split' },
              ] as const
            ).map((t) => (
              <button
                key={t.key}
                type="button"
                onClick={() => {
                  setMode(t.key);
                  setError(null);
                }}
                className={cn(
                  'rounded-lg border py-2 text-xs font-medium cursor-pointer',
                  mode === t.key
                    ? 'border-[#9A3412] bg-[#9A3412] text-white'
                    : 'border-[#E7E5E4] bg-white text-[#57534E] hover:bg-[#FAF8F5]'
                )}
              >
                {t.label}
              </button>
            ))}
          </div>

          {error && (
            <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800">
              {error}
            </p>
          )}

          {mode !== 'split' && (
            <div>
              <label className="mb-1 block text-xs font-medium text-[#57534E]">
                Payment Amount (Max {formatINR(balanceDue, true)})
              </label>
              <Input
                type="number"
                step="0.01"
                min={0.01}
                max={balanceDue}
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
              />
            </div>
          )}

          {mode === 'upi' && (
            <div className="space-y-3 rounded-lg border border-[#E7E5E4] bg-[#FAF8F5] p-3 text-xs">
              <div className="flex items-center gap-3">
                <div className="flex h-14 w-14 shrink-0 flex-col items-center justify-center rounded border border-[#D6D3D1] bg-white">
                  <QrCode className="h-7 w-7 text-[#9A3412]" />
                  <span className="text-[8px] font-semibold">STATIC QR</span>
                </div>
                <div>
                  <p className="font-semibold text-[#1C1917]">{settings.staticUpiPayeeName}</p>
                  <p className="font-mono text-[#57534E]">{settings.staticUpiVpa}</p>
                </div>
              </div>
              <Input
                value={upiRef}
                onChange={(e) => setUpiRef(e.target.value)}
                placeholder="Customer-submitted UTR (optional)"
                className="bg-white text-xs"
              />
              <div className="flex items-start gap-1.5 text-[11px] text-amber-900">
                <ShieldAlert className="h-3.5 w-3.5 shrink-0 mt-0.5 text-[#9A3412]" />
                <span>UPI stays Pending Verification until manually verified by manager.</span>
              </div>
            </div>
          )}

          {mode === 'split' && (
            <div className="space-y-3 rounded-lg border border-[#E7E5E4] bg-[#FAF8F5] p-3 text-xs">
              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="mb-1 block text-[#57534E]">Cash (₹)</label>
                  <Input
                    type="number"
                    min={0}
                    step="0.01"
                    value={splitCash}
                    onChange={(e) => setSplitCash(e.target.value)}
                    className="bg-white"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[#57534E]">UPI (₹)</label>
                  <Input
                    type="number"
                    min={0}
                    step="0.01"
                    value={splitUpi}
                    onChange={(e) => setSplitUpi(e.target.value)}
                    className="bg-white"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[#57534E]">Card (₹)</label>
                  <Input
                    type="number"
                    min={0}
                    step="0.01"
                    value={splitCard}
                    onChange={(e) => setSplitCard(e.target.value)}
                    className="bg-white"
                  />
                </div>
              </div>
              {Number(splitUpi) > 0 && (
                <Input
                  value={splitUpiRef}
                  onChange={(e) => setSplitUpiRef(e.target.value)}
                  placeholder="UPI UTR reference (optional)"
                  className="bg-white"
                />
              )}
              <div className="flex justify-between border-t border-[#E7E5E4] pt-2">
                <span>Allocated: {formatINR(splitCheck.totalPaid, true)}</span>
                <span className={splitCheck.isOverpaid ? 'text-red-700 font-semibold' : ''}>
                  {splitCheck.isOverpaid
                    ? 'Exceeds balance due!'
                    : `Remaining: ${formatINR(splitCheck.remaining, true)}`}
                </span>
              </div>
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" disabled={submitting}>
              {submitting ? 'Recording...' : 'Save Payment'}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
