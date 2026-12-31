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
import { calculateCashChange, validateSplitPayment } from '@/features/pos/calculations';
import { useHotelSettingsStore } from '@/stores/useHotelSettingsStore';
import type { PosPaymentLeg } from '@/types';
import { cn } from '@/utils/cn';
import { formatINR } from '@/utils/format';

type PaymentTab = 'cash' | 'upi' | 'card' | 'split' | 'unpaid';

interface PosPaymentDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  finalPayable: number;
  submitting: boolean;
  onConfirm: (legs: PosPaymentLeg[]) => Promise<void>;
}

export function PosPaymentDialog({
  open,
  onOpenChange,
  finalPayable,
  submitting,
  onConfirm,
}: PosPaymentDialogProps) {
  const settings = useHotelSettingsStore();
  const [tab, setTab] = useState<PaymentTab>('cash');
  const [cashReceived, setCashReceived] = useState(String(finalPayable));
  const [upiRef, setUpiRef] = useState('');
  const [splitCash, setSplitCash] = useState('0');
  const [splitUpi, setSplitUpi] = useState('0');
  const [splitCard, setSplitCard] = useState('0');
  const [splitUpiRef, setSplitUpiRef] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setError(null);
    setTab('cash');
    setCashReceived(String(finalPayable));
    setUpiRef('');
    setSplitCash(String(finalPayable));
    setSplitUpi('0');
    setSplitCard('0');
    setSplitUpiRef('');
  }, [open, finalPayable]);

  const cashCalc = calculateCashChange(finalPayable, Number(cashReceived) || 0);

  const splitLegs: PosPaymentLeg[] = [
    { method: 'Cash', amount: Number(splitCash) || 0 },
    { method: 'UPI (Demo)', amount: Number(splitUpi) || 0, reference: splitUpiRef.trim() || undefined },
    { method: 'Card (Demo)', amount: Number(splitCard) || 0 },
  ];
  const splitCheck = validateSplitPayment(finalPayable, splitLegs);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (tab === 'cash') {
      if (!cashCalc.isSufficient) {
        setError(`Cash received must be at least ${formatINR(finalPayable)}.`);
        return;
      }
      await onConfirm([{ method: 'Cash', amount: finalPayable }]);
      return;
    }

    if (tab === 'upi') {
      await onConfirm([
        { method: 'UPI (Demo)', amount: finalPayable, reference: upiRef.trim() || undefined },
      ]);
      return;
    }

    if (tab === 'card') {
      await onConfirm([{ method: 'Card (Demo)', amount: finalPayable }]);
      return;
    }

    if (tab === 'split') {
      if (splitCheck.isOverpaid) {
        setError('Split payment total exceeds final payable amount.');
        return;
      }
      if (!splitCheck.valid) {
        setError('Enter at least one positive split payment amount.');
        return;
      }
      await onConfirm(splitLegs.filter((l) => l.amount > 0));
      return;
    }

    // Unpaid KOT
    await onConfirm([]);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Record Payment &amp; Send KOT</DialogTitle>
          <DialogDescription>
            Final Payable: <strong className="text-[#1C1917]">{formatINR(finalPayable, true)}</strong>
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-5 gap-1.5">
            {(
              [
                { key: 'cash', label: 'Cash' },
                { key: 'upi', label: 'UPI QR' },
                { key: 'card', label: 'Card' },
                { key: 'split', label: 'Split' },
                { key: 'unpaid', label: 'Unpaid KOT' },
              ] as const
            ).map((t) => (
              <button
                key={t.key}
                type="button"
                onClick={() => {
                  setTab(t.key);
                  setError(null);
                }}
                className={cn(
                  'rounded-lg border py-2 text-xs font-medium cursor-pointer',
                  tab === t.key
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

          {tab === 'cash' && (
            <div className="space-y-3 rounded-lg border border-[#E7E5E4] bg-[#FAF8F5] p-4">
              <div>
                <label className="mb-1 block text-xs font-medium text-[#57534E]">
                  Cash Received (INR)
                </label>
                <Input
                  type="number"
                  min={0}
                  step="1"
                  value={cashReceived}
                  onChange={(e) => setCashReceived(e.target.value)}
                />
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-[#57534E]">Change to Return</span>
                <span className="font-semibold text-emerald-800 tabular-nums">
                  {formatINR(cashCalc.changeToReturn, true)}
                </span>
              </div>
            </div>
          )}

          {tab === 'upi' && (
            <div className="space-y-3 rounded-lg border border-[#E7E5E4] bg-[#FAF8F5] p-4">
              <div className="flex items-center gap-4">
                <div className="flex h-20 w-20 shrink-0 flex-col items-center justify-center rounded-lg border border-[#D6D3D1] bg-white text-[#1C1917]">
                  <QrCode className="h-10 w-10 text-[#9A3412]" />
                  <span className="text-[9px] font-semibold">STATIC QR</span>
                </div>
                <div className="text-xs space-y-1">
                  <p className="font-semibold text-[#1C1917]">{settings.staticUpiPayeeName}</p>
                  <p className="font-mono text-[#57534E]">{settings.staticUpiVpa}</p>
                  <p className="text-[11px] text-[#78716C]">
                    Amount: {formatINR(finalPayable, true)}
                  </p>
                </div>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-[#57534E]">
                  Customer-Submitted UTR / Reference (Optional)
                </label>
                <Input
                  value={upiRef}
                  onChange={(e) => setUpiRef(e.target.value)}
                  placeholder="12-digit UTR reference..."
                />
              </div>
              <div className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 p-2.5 text-[11px] text-amber-950">
                <ShieldAlert className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#9A3412]" />
                <span>
                  Staff-recorded UPI is marked <strong>Pending Verification</strong>. Manager must confirm actual bank credit in Payments.
                </span>
              </div>
            </div>
          )}

          {tab === 'card' && (
            <div className="rounded-lg border border-[#E7E5E4] bg-[#FAF8F5] p-4 text-xs text-[#57534E]">
              Record card swipe / tap settlement for{' '}
              <strong className="text-[#1C1917]">{formatINR(finalPayable, true)}</strong> (Demo).
            </div>
          )}

          {tab === 'split' && (
            <div className="space-y-3 rounded-lg border border-[#E7E5E4] bg-[#FAF8F5] p-4 text-xs">
              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="mb-1 block text-[#57534E]">Cash (₹)</label>
                  <Input
                    type="number"
                    min={0}
                    value={splitCash}
                    onChange={(e) => setSplitCash(e.target.value)}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[#57534E]">UPI (₹)</label>
                  <Input
                    type="number"
                    min={0}
                    value={splitUpi}
                    onChange={(e) => setSplitUpi(e.target.value)}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[#57534E]">Card (₹)</label>
                  <Input
                    type="number"
                    min={0}
                    value={splitCard}
                    onChange={(e) => setSplitCard(e.target.value)}
                  />
                </div>
              </div>
              {Number(splitUpi) > 0 && (
                <Input
                  value={splitUpiRef}
                  onChange={(e) => setSplitUpiRef(e.target.value)}
                  placeholder="UPI UTR reference (optional)"
                />
              )}
              <div className="flex justify-between pt-1 border-t border-[#E7E5E4]">
                <span>Allocated: {formatINR(splitCheck.totalPaid, true)}</span>
                <span className={splitCheck.isOverpaid ? 'text-red-700 font-semibold' : ''}>
                  {splitCheck.isOverpaid
                    ? 'Overpaid!'
                    : `Remaining: ${formatINR(splitCheck.remaining, true)}`}
                </span>
              </div>
            </div>
          )}

          {tab === 'unpaid' && (
            <div className="rounded-lg border border-[#E7E5E4] bg-[#FAF8F5] p-4 text-xs text-[#57534E]">
              Send KOT to Kitchen now and mark invoice as <strong>Unpaid</strong> for settlement later.
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={submitting}>
              {submitting ? 'Processing...' : 'Confirm Order & Print Receipt'}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
