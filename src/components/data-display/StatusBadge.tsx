import { Badge } from '@/components/ui/badge';

const STATUS_MAP: Record<
  string,
  { label: string; variant: 'default' | 'brand' | 'success' | 'warning' | 'danger' | 'info' }
> = {
  pending: { label: 'Pending', variant: 'warning' },
  confirmed: { label: 'Confirmed', variant: 'info' },
  preparing: { label: 'Preparing', variant: 'brand' },
  ready: { label: 'Ready', variant: 'success' },
  completed: { label: 'Completed', variant: 'success' },
  cancelled: { label: 'Cancelled', variant: 'danger' },
  paid: { label: 'Paid', variant: 'success' },
  'partially-paid': { label: 'Partially Paid', variant: 'warning' },
  'pending-verification': { label: 'Pending Verification', variant: 'warning' },
  unpaid: { label: 'Unpaid', variant: 'warning' },
  void: { label: 'Void', variant: 'danger' },
  refunded: { label: 'Refunded', variant: 'default' },
  'on-duty': { label: 'On Duty', variant: 'success' },
  'off-duty': { label: 'Off Duty', variant: 'default' },
  'on-leave': { label: 'On Leave', variant: 'warning' },
  received: { label: 'Received', variant: 'success' },
  ordered: { label: 'Ordered', variant: 'info' },
  draft: { label: 'Draft', variant: 'default' },
  available: { label: 'Available', variant: 'success' },
  unavailable: { label: 'Unavailable', variant: 'danger' },
  active: { label: 'Active', variant: 'success' },
  inactive: { label: 'Inactive', variant: 'default' },
  'pending-manual-check': { label: 'Verify UPI', variant: 'warning' },
  verified: { label: 'UPI Verified', variant: 'success' },
  rejected: { label: 'UPI Rejected', variant: 'danger' },
  'not-applicable': { label: 'N/A', variant: 'default' },
  credited: { label: 'Credited', variant: 'success' },
  'refund-required': { label: 'Refund Required', variant: 'danger' },
  'refund-pending': { label: 'Refund Pending', variant: 'warning' },
  'refund-completed': { label: 'Refund Completed', variant: 'success' },
  'refund-rejected': { label: 'Refund Rejected', variant: 'default' },
  'in-stock': { label: 'In Stock', variant: 'success' },
  'low-stock': { label: 'Low Stock', variant: 'warning' },
  'out-of-stock': { label: 'Out of Stock', variant: 'danger' },
  'partially-received': { label: 'Partially Received', variant: 'brand' },
  approved: { label: 'Approved', variant: 'info' },
  returned: { label: 'Returned', variant: 'success' },
};

export function StatusBadge({ status }: { status: string }) {
  const cfg = STATUS_MAP[status] ?? { label: status, variant: 'default' as const };
  return <Badge variant={cfg.variant}>{cfg.label}</Badge>;
}
