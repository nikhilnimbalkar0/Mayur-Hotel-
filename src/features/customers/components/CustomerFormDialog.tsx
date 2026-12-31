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
import { customerService } from '@/services';
import { useUIStore } from '@/stores/useUIStore';
import type { Customer, CustomerType } from '@/types';

interface CustomerFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  editingCustomer: Customer | null;
  onSaved: () => void;
}

export function CustomerFormDialog({
  open,
  onOpenChange,
  editingCustomer,
  onSaved,
}: CustomerFormDialogProps) {
  const addToast = useUIStore((s) => s.addToast);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [customerType, setCustomerType] = useState<CustomerType>('regular');
  const [address, setAddress] = useState('');
  const [gstin, setGstin] = useState('');
  const [notes, setNotes] = useState('');
  const [isActive, setIsActive] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setError(null);
    if (editingCustomer) {
      setName(editingCustomer.name);
      setPhone(editingCustomer.phone);
      setEmail(editingCustomer.email ?? '');
      setCustomerType(editingCustomer.customerType ?? 'regular');
      setAddress(editingCustomer.address ?? '');
      setGstin(editingCustomer.gstin ?? '');
      setNotes(editingCustomer.notes ?? '');
      setIsActive(editingCustomer.isActive ?? true);
    } else {
      setName('');
      setPhone('');
      setEmail('');
      setCustomerType('regular');
      setAddress('');
      setGstin('');
      setNotes('');
      setIsActive(true);
    }
  }, [open, editingCustomer]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSaving(true);
    try {
      if (editingCustomer) {
        await customerService.updateCustomer(editingCustomer.id, {
          name,
          phone,
          email,
          customerType,
          address,
          gstin,
          notes,
          isActive,
        });
        addToast({ title: `Updated ${name.trim()}`, variant: 'success' });
      } else {
        await customerService.createCustomer({
          name,
          phone,
          email,
          customerType,
          address,
          gstin,
          notes,
          isActive,
        });
        addToast({ title: `Added customer ${name.trim()}`, variant: 'success' });
      }
      onSaved();
      onOpenChange(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save customer.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>
            {editingCustomer ? `Edit Customer — ${editingCustomer.name}` : 'Add Customer'}
          </DialogTitle>
          <DialogDescription>
            Admin customer directory record (Demo Data — stored in browser memory).
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-3 text-xs">
          {error && (
            <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-red-800">
              {error}
            </p>
          )}

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block font-medium text-[#57534E]">
                Customer Name *
              </label>
              <Input
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Aarav Kulkarni"
              />
            </div>
            <div>
              <label className="mb-1 block font-medium text-[#57534E]">
                Mobile Number *
              </label>
              <Input
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+91 98201 44510"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block font-medium text-[#57534E]">Email</label>
              <Input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="guest@example.com"
              />
            </div>
            <div>
              <label className="mb-1 block font-medium text-[#57534E]">Customer Type</label>
              <select
                value={customerType}
                onChange={(e) => setCustomerType(e.target.value as CustomerType)}
                className="h-9 w-full rounded-lg border border-[#D6D3D1] bg-white px-2.5 text-xs"
              >
                <option value="regular">Regular</option>
                <option value="walk-in">Walk-in</option>
                <option value="corporate">Business / Corporate</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block font-medium text-[#57534E]">
                GST Number (Optional)
              </label>
              <Input
                value={gstin}
                onChange={(e) => setGstin(e.target.value)}
                placeholder="27AABCU9603R1ZM"
              />
            </div>
            <div className="flex items-end pb-1.5">
              <label className="flex items-center gap-2 font-medium text-[#1C1917] cursor-pointer">
                <input
                  type="checkbox"
                  checked={isActive}
                  onChange={(e) => setIsActive(e.target.checked)}
                  className="h-4 w-4 rounded border-[#D6D3D1]"
                />
                Active Customer
              </label>
            </div>
          </div>

          <div>
            <label className="mb-1 block font-medium text-[#57534E]">Address (Optional)</label>
            <Input
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder="Street, Area, City"
            />
          </div>

          <div>
            <label className="mb-1 block font-medium text-[#57534E]">Notes (Optional)</label>
            <Input
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Dietary preferences, billing notes..."
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={saving}>
              {saving ? 'Saving...' : editingCustomer ? 'Save Changes' : 'Create Customer'}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
