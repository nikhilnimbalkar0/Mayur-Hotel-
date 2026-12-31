import { useState } from 'react';
import { X, Phone, Mail, MapPin, FileText, ShieldAlert } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { StatusBadge } from '@/components/data-display/StatusBadge';
import type { CustomerFinancialView } from '@/features/customers/utils';
import { customerService } from '@/services';
import { useUIStore } from '@/stores/useUIStore';
import { formatDateTime, formatINR } from '@/utils/format';

interface CustomerDetailDrawerProps {
  view: CustomerFinancialView | null;
  onClose: () => void;
  onEdit: () => void;
  onChanged: () => void;
}

export function CustomerDetailDrawer({
  view,
  onClose,
  onEdit,
  onChanged,
}: CustomerDetailDrawerProps) {
  const addToast = useUIStore((s) => s.addToast);
  const [error, setError] = useState<string | null>(null);

  if (!view) return null;
  const { customer } = view;

  const handleToggleActive = async () => {
    setError(null);
    try {
      await customerService.setCustomerActive(customer.id, !view.isActive);
      addToast({
        title: `${customer.name} ${view.isActive ? 'deactivated' : 'activated'}`,
        variant: 'success',
      });
      onChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Status update failed.');
    }
  };

  const handleDelete = async () => {
    setError(null);
    try {
      await customerService.deleteCustomer(customer.id);
      addToast({ title: `Deleted ${customer.name}`, variant: 'success' });
      onChanged();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Delete blocked.');
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/40" onClick={onClose}>
      <div
        role="dialog"
        aria-label={`Customer Details — ${customer.name}`}
        className="h-full w-full max-w-2xl overflow-y-auto bg-white p-6 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 border-b border-[#E7E5E4] pb-4">
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-lg font-bold text-[#1C1917]">{customer.name}</h2>
              <Badge variant={view.isActive ? 'success' : 'default'}>
                {view.isActive ? 'Active' : 'Inactive'}
              </Badge>
              <Badge variant="default" className="capitalize">
                {view.customerType === 'corporate' ? 'Business / Corporate' : view.customerType}
              </Badge>
            </div>
            <p className="mt-1 text-xs text-[#78716C]">Customer ID: {customer.id}</p>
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
          <div className="mt-4 flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800">
            <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {/* Contact & Profile */}
        <div className="mt-4 grid grid-cols-1 gap-3 rounded-xl border border-[#E7E5E4] bg-[#FAF8F5] p-4 text-xs sm:grid-cols-2">
          <div className="flex items-center gap-2 text-[#1C1917]">
            <Phone className="h-3.5 w-3.5 text-[#78716C]" />
            <span>{customer.phone}</span>
          </div>
          <div className="flex items-center gap-2 text-[#1C1917]">
            <Mail className="h-3.5 w-3.5 text-[#78716C]" />
            <span>{customer.email || 'No email'}</span>
          </div>
          {customer.address && (
            <div className="flex items-center gap-2 text-[#57534E] sm:col-span-2">
              <MapPin className="h-3.5 w-3.5 text-[#78716C]" />
              <span>{customer.address}</span>
            </div>
          )}
          {customer.gstin && (
            <div className="flex items-center gap-2 text-[#57534E]">
              <FileText className="h-3.5 w-3.5 text-[#78716C]" />
              <span>GSTIN: {customer.gstin}</span>
            </div>
          )}
          {customer.notes && (
            <div className="text-[#57534E] sm:col-span-2">
              <span className="font-medium text-[#1C1917]">Notes:</span> {customer.notes}
            </div>
          )}
        </div>

        {/* Financial Summary */}
        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="rounded-xl border border-[#E7E5E4] p-3">
            <p className="text-[11px] text-[#78716C]">Total Orders</p>
            <p className="mt-1 text-base font-bold tabular-nums text-[#1C1917]">
              {view.validOrderCount}
            </p>
          </div>
          <div className="rounded-xl border border-[#E7E5E4] p-3">
            <p className="text-[11px] text-[#78716C]">Purchase Value</p>
            <p className="mt-1 text-base font-bold tabular-nums text-[#1C1917]">
              {formatINR(view.totalPurchaseAmount)}
            </p>
          </div>
          <div className="rounded-xl border border-[#E7E5E4] p-3">
            <p className="text-[11px] text-[#78716C]">Collected</p>
            <p className="mt-1 text-base font-bold tabular-nums text-emerald-700">
              {formatINR(view.collectedAmount)}
            </p>
          </div>
          <div className="rounded-xl border border-[#E7E5E4] p-3">
            <p className="text-[11px] text-[#78716C]">Outstanding</p>
            <p className="mt-1 text-base font-bold tabular-nums text-amber-700">
              {formatINR(view.outstandingBalance)}
            </p>
          </div>
        </div>

        {view.pendingUpiAmount > 0 && (
          <p className="mt-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
            Includes {formatINR(view.pendingUpiAmount)} in UPI submissions awaiting manual
            bank verification (not counted as collected).
          </p>
        )}

        {/* Order History */}
        <div className="mt-5">
          <h3 className="text-xs font-semibold uppercase tracking-wide text-[#78716C]">
            Order History ({view.linkedOrders.length})
          </h3>
          {view.linkedOrders.length === 0 ? (
            <p className="mt-2 text-xs text-[#78716C]">No linked orders in current session.</p>
          ) : (
            <div className="mt-2 space-y-2">
              {view.linkedOrders.map((o) => (
                <div
                  key={o.id}
                  className="flex items-center justify-between rounded-lg border border-[#E7E5E4] px-3 py-2 text-xs"
                >
                  <div>
                    <p className="font-semibold text-[#1C1917]">
                      {o.orderNumber} • <span className="capitalize">{o.channel}</span>
                    </p>
                    <p className="text-[11px] text-[#78716C]">{formatDateTime(o.createdAt)}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <StatusBadge status={o.status} />
                    <span className="font-semibold tabular-nums">
                      {formatINR(o.totalAmount)}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Invoice History */}
        <div className="mt-5">
          <h3 className="text-xs font-semibold uppercase tracking-wide text-[#78716C]">
            Invoice History ({view.linkedInvoices.length})
          </h3>
          {view.linkedInvoices.length === 0 ? (
            <p className="mt-2 text-xs text-[#78716C]">No linked invoices.</p>
          ) : (
            <div className="mt-2 space-y-2">
              {view.linkedInvoices.map((inv) => (
                <div
                  key={inv.id}
                  className="flex items-center justify-between rounded-lg border border-[#E7E5E4] px-3 py-2 text-xs"
                >
                  <div>
                    <p className="font-semibold text-[#1C1917]">{inv.invoiceNumber}</p>
                    <p className="text-[11px] text-[#78716C]">
                      Order {inv.orderNumber} • {formatDateTime(inv.date)}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <StatusBadge status={inv.status} />
                    <span className="font-semibold tabular-nums">
                      {formatINR(inv.totalAmount)}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Payment History */}
        <div className="mt-5">
          <h3 className="text-xs font-semibold uppercase tracking-wide text-[#78716C]">
            Payment History ({view.linkedTransactions.length})
          </h3>
          {view.linkedTransactions.length === 0 ? (
            <p className="mt-2 text-xs text-[#78716C]">No payment transactions recorded.</p>
          ) : (
            <div className="mt-2 space-y-2">
              {view.linkedTransactions.map((txn) => (
                <div
                  key={txn.id}
                  className="flex items-center justify-between rounded-lg border border-[#E7E5E4] px-3 py-2 text-xs"
                >
                  <div>
                    <p className="font-semibold text-[#1C1917]">
                      {txn.method} • {txn.transactionRef}
                    </p>
                    <p className="text-[11px] text-[#78716C]">
                      {txn.invoiceNumber} • {formatDateTime(txn.timestamp)}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <StatusBadge status={txn.status} />
                    <span className="font-semibold tabular-nums">{formatINR(txn.amount)}</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="mt-6 flex flex-wrap items-center justify-between gap-2 border-t border-[#E7E5E4] pt-4">
          <div className="flex gap-2">
            <Button size="sm" variant="outline" onClick={handleToggleActive}>
              {view.isActive ? 'Deactivate' : 'Activate'}
            </Button>
            <Button
              size="sm"
              variant="outline"
              className="text-red-700 hover:bg-red-50"
              onClick={handleDelete}
            >
              Delete
            </Button>
          </div>
          <div className="flex gap-2">
            <Button size="sm" variant="outline" onClick={onClose}>
              Close
            </Button>
            <Button size="sm" onClick={onEdit}>
              Edit Customer
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
