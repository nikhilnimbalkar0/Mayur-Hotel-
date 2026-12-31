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
import { inventoryService } from '@/services';
import { useUIStore } from '@/stores/useUIStore';
import type { Supplier } from '@/types';

interface SupplierFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  editingSupplier: Supplier | null;
  onSuccess: () => void;
}

export function SupplierFormDialog({
  open,
  onOpenChange,
  editingSupplier,
  onSuccess,
}: SupplierFormDialogProps) {
  const addToast = useUIStore((s) => s.addToast);
  const [name, setName] = useState('');
  const [category, setCategory] = useState('Grains & Staples');
  const [contactPerson, setContactPerson] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [gstin, setGstin] = useState('');
  const [address, setAddress] = useState('');
  const [outstandingBalance, setOutstandingBalance] = useState('0');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setError(null);
    if (editingSupplier) {
      setName(editingSupplier.name);
      setCategory(editingSupplier.category);
      setContactPerson(editingSupplier.contactPerson);
      setPhone(editingSupplier.phone);
      setEmail(editingSupplier.email ?? '');
      setGstin(editingSupplier.gstin);
      setAddress(editingSupplier.address ?? '');
      setOutstandingBalance(String(editingSupplier.outstandingBalance));
    } else {
      setName('');
      setCategory('Grains & Staples');
      setContactPerson('');
      setPhone('');
      setEmail('');
      setGstin('');
      setAddress('');
      setOutstandingBalance('0');
    }
  }, [open, editingSupplier]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      if (editingSupplier) {
        await inventoryService.updateSupplier(editingSupplier.id, {
          name,
          category,
          contactPerson,
          phone,
          email: email.trim() || undefined,
          gstin,
          address: address.trim() || undefined,
          outstandingBalance: Number(outstandingBalance) || 0,
        });
        addToast({ title: `Updated supplier "${name.trim()}"`, variant: 'success' });
      } else {
        await inventoryService.createSupplier({
          name,
          category,
          contactPerson,
          phone,
          email: email.trim() || undefined,
          gstin,
          address: address.trim() || undefined,
          outstandingBalance: Number(outstandingBalance) || 0,
          isActive: true,
        });
        addToast({ title: `Added supplier "${name.trim()}"`, variant: 'success' });
      }
      onSuccess();
      onOpenChange(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save supplier.');
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>{editingSupplier ? 'Edit Supplier' : 'Add Supplier'}</DialogTitle>
          <DialogDescription>Manage hotel vendor contact and GSTIN details.</DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-3 text-xs">
          {error && (
            <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-red-800">
              {error}
            </p>
          )}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block font-medium text-[#57534E]">Supplier Name *</label>
              <Input value={name} onChange={(e) => setName(e.target.value)} required />
            </div>
            <div>
              <label className="mb-1 block font-medium text-[#57534E]">Category</label>
              <Input value={category} onChange={(e) => setCategory(e.target.value)} />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block font-medium text-[#57534E]">Contact Person</label>
              <Input value={contactPerson} onChange={(e) => setContactPerson(e.target.value)} />
            </div>
            <div>
              <label className="mb-1 block font-medium text-[#57534E]">Mobile Number</label>
              <Input value={phone} onChange={(e) => setPhone(e.target.value)} />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block font-medium text-[#57534E]">Email</label>
              <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
            </div>
            <div>
              <label className="mb-1 block font-medium text-[#57534E]">GSTIN</label>
              <Input value={gstin} onChange={(e) => setGstin(e.target.value)} />
            </div>
          </div>
          <div>
            <label className="mb-1 block font-medium text-[#57534E]">Address</label>
            <Input value={address} onChange={(e) => setAddress(e.target.value)} />
          </div>
          <div className="max-w-xs">
            <label className="mb-1 block font-medium text-[#57534E]">Opening Payable (₹)</label>
            <Input
              type="number"
              min={0}
              value={outstandingBalance}
              onChange={(e) => setOutstandingBalance(e.target.value)}
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit">{editingSupplier ? 'Update Supplier' : 'Create Supplier'}</Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
