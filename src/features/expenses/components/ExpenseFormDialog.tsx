import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { getLocalDateKey } from '@/features/dashboard/calculations';
import { STANDARD_EXPENSE_CATEGORIES } from '@/features/expenses/utils';
import { expenseService } from '@/services';
import { useUIStore } from '@/stores/useUIStore';
import type { Expense, ExpenseStatus } from '@/types';

interface ExpenseFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  editingExpense: Expense | null;
  categories: string[];
  onSaved: () => void;
}

export function ExpenseFormDialog({
  open,
  onOpenChange,
  editingExpense,
  categories,
  onSaved,
}: ExpenseFormDialogProps) {
  const addToast = useUIStore((s) => s.addToast);
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('Raw Materials');
  const [customCategory, setCustomCategory] = useState('');
  const [vendor, setVendor] = useState('');
  const [amount, setAmount] = useState('1500');
  const [date, setDate] = useState(getLocalDateKey());
  const [paymentMode, setPaymentMode] = useState('Cash');
  const [referenceNumber, setReferenceNumber] = useState('');
  const [attachmentUrl, setAttachmentUrl] = useState('');
  const [notes, setNotes] = useState('');
  const [status, setStatus] = useState<Extract<ExpenseStatus, 'draft' | 'pending' | 'approved'>>('pending');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const isPaid = editingExpense?.status === 'paid';
  const allCategories = Array.from(new Set([...STANDARD_EXPENSE_CATEGORIES, ...categories]));

  useEffect(() => {
    if (!open) return;
    setError(null);
    setCustomCategory('');
    if (editingExpense) {
      setTitle(editingExpense.title);
      setCategory(editingExpense.category);
      setVendor(editingExpense.vendor ?? '');
      setAmount(String(editingExpense.amount));
      setDate(editingExpense.date);
      setPaymentMode(editingExpense.paymentMode);
      setReferenceNumber(editingExpense.referenceNumber ?? '');
      setAttachmentUrl(editingExpense.attachmentUrl ?? '');
      setNotes(editingExpense.notes ?? '');
      setStatus(
        editingExpense.status === 'draft' || editingExpense.status === 'approved'
          ? editingExpense.status
          : 'pending'
      );
    } else {
      setTitle('');
      setCategory('Raw Materials');
      setVendor('');
      setAmount('1500');
      setDate(getLocalDateKey());
      setPaymentMode('Cash');
      setReferenceNumber('');
      setAttachmentUrl('');
      setNotes('');
      setStatus('pending');
    }
  }, [open, editingExpense]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSaving(true);
    try {
      const finalCategory =
        category === '__custom__' ? customCategory.trim() : category;
      if (editingExpense) {
        await expenseService.updateExpense(editingExpense.id, {
          title,
          category: finalCategory,
          vendor,
          amount: isPaid ? editingExpense.amount : Number(amount),
          date: isPaid ? editingExpense.date : date,
          paymentMode: isPaid ? editingExpense.paymentMode : paymentMode,
          referenceNumber,
          attachmentUrl,
          notes,
        });
        addToast({ title: `Updated expense`, variant: 'success' });
      } else {
        await expenseService.createExpense({
          title,
          category: finalCategory,
          vendor,
          amount: Number(amount),
          date,
          paymentMode,
          referenceNumber,
          attachmentUrl,
          notes,
          recordedBy: 'Rajeshwar Rao',
          status,
        });
        addToast({ title: `Recorded expense (${status})`, variant: 'success' });
      }
      onSaved();
      onOpenChange(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save expense.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>
            {editingExpense ? `Edit Expense — ${editingExpense.id}` : 'Record Expense'}
          </DialogTitle>
          <DialogDescription>
            {isPaid
              ? 'This expense is already Paid; financial amount, date, and method are locked.'
              : 'Operating expense record (Demo Data).'}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-3 text-xs">
          {error && (
            <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-red-800">
              {error}
            </p>
          )}

          <div>
            <label className="mb-1 block font-medium text-[#57534E]">Description *</label>
            <Input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Commercial LPG Cylinders"
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block font-medium text-[#57534E]">Category *</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="h-9 w-full rounded-lg border border-[#D6D3D1] bg-white px-2.5 text-xs"
              >
                {allCategories.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
                <option value="__custom__">+ Custom Category</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block font-medium text-[#57534E]">Vendor / Payee</label>
              <Input
                value={vendor}
                onChange={(e) => setVendor(e.target.value)}
                placeholder="e.g. Bharat Gas Agency"
              />
            </div>
          </div>

          {category === '__custom__' && (
            <div>
              <label className="mb-1 block font-medium text-[#57534E]">
                Custom Category Name *
              </label>
              <Input
                value={customCategory}
                onChange={(e) => setCustomCategory(e.target.value)}
                placeholder="Enter category name"
              />
            </div>
          )}

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label className="mb-1 block font-medium text-[#57534E]">Amount (INR) *</label>
              <Input
                type="number"
                min={0.01}
                step="0.01"
                disabled={isPaid}
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
              />
            </div>
            <div>
              <label className="mb-1 block font-medium text-[#57534E]">Date *</label>
              <Input
                type="date"
                disabled={isPaid}
                value={date}
                onChange={(e) => setDate(e.target.value)}
              />
            </div>
            <div>
              <label className="mb-1 block font-medium text-[#57534E]">Payment Method</label>
              <select
                disabled={isPaid}
                value={paymentMode}
                onChange={(e) => setPaymentMode(e.target.value)}
                className="h-9 w-full rounded-lg border border-[#D6D3D1] bg-white px-2.5 text-xs disabled:opacity-60"
              >
                <option value="Cash">Cash</option>
                <option value="UPI (Demo)">UPI (Demo)</option>
                <option value="Bank Transfer (Demo)">Bank Transfer (Demo)</option>
                <option value="Card (Demo)">Card (Demo)</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block font-medium text-[#57534E]">
                Reference Number (Optional)
              </label>
              <Input
                value={referenceNumber}
                onChange={(e) => setReferenceNumber(e.target.value)}
                placeholder="Bill / UTR / Voucher #"
              />
            </div>
            {!editingExpense && (
              <div>
                <label className="mb-1 block font-medium text-[#57534E]">Initial Status</label>
                <select
                  value={status}
                  onChange={(e) =>
                    setStatus(
                      e.target.value as Extract<ExpenseStatus, 'draft' | 'pending' | 'approved'>
                    )
                  }
                  className="h-9 w-full rounded-lg border border-[#D6D3D1] bg-white px-2.5 text-xs"
                >
                  <option value="draft">Draft</option>
                  <option value="pending">Pending</option>
                  <option value="approved">Approved</option>
                </select>
              </div>
            )}
          </div>

          <div>
            <label className="mb-1 block font-medium text-[#57534E]">
              Attachment URL (Optional)
            </label>
            <Input
              value={attachmentUrl}
              onChange={(e) => setAttachmentUrl(e.target.value)}
              placeholder="https://..."
            />
          </div>

          <div>
            <label className="mb-1 block font-medium text-[#57534E]">Notes (Optional)</label>
            <Input value={notes} onChange={(e) => setNotes(e.target.value)} />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={saving}>
              {saving ? 'Saving...' : editingExpense ? 'Save Changes' : 'Save Expense'}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
