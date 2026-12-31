import { useCallback, useMemo, useState } from 'react';
import { PackageCheck, Pencil, Plus, Printer, XCircle } from 'lucide-react';
import { PageHeader } from '@/components/common/PageHeader';
import { SearchFilterBar } from '@/components/common/SearchFilterBar';
import { DataTable, type ColumnDef } from '@/components/data-display/DataTable';
import { StatusBadge } from '@/components/data-display/StatusBadge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { PurchaseOrderFormDialog } from '@/features/purchases/components/PurchaseOrderFormDialog';
import { ReceiveGrnDialog } from '@/features/purchases/components/ReceiveGrnDialog';
import { SupplierFormDialog } from '@/features/purchases/components/SupplierFormDialog';
import { useAsyncData } from '@/hooks/useAsyncData';
import { inventoryService } from '@/services';
import { useUIStore } from '@/stores/useUIStore';
import type { GoodsReceivedNote, PurchaseOrder, PurchaseReturn, Supplier } from '@/types';
import { formatDateTime, formatINR } from '@/utils/format';

export function PurchasesPage() {
  const addToast = useUIStore((s) => s.addToast);

  const fetchPOs = useCallback(() => inventoryService.getPurchaseOrders(), []);
  const fetchGrns = useCallback(() => inventoryService.getGoodsReceivedNotes(), []);
  const fetchReturns = useCallback(() => inventoryService.getPurchaseReturns(), []);
  const fetchSuppliers = useCallback(() => inventoryService.getSuppliers(), []);
  const fetchItems = useCallback(() => inventoryService.getInventoryItems(), []);

  const { data: purchases, loading: poLoading, reload: reloadPOs } = useAsyncData(fetchPOs, []);
  const { data: grns, loading: grnLoading, reload: reloadGrns } = useAsyncData(fetchGrns, []);
  const { data: returns, loading: retLoading, reload: reloadReturns } = useAsyncData(fetchReturns, []);
  const { data: suppliers, loading: supLoading, reload: reloadSuppliers } = useAsyncData(fetchSuppliers, []);
  const { data: inventoryItems, reload: reloadInv } = useAsyncData(fetchItems, []);

  const reloadAll = useCallback(() => {
    reloadPOs();
    reloadGrns();
    reloadReturns();
    reloadSuppliers();
    reloadInv();
  }, [reloadPOs, reloadGrns, reloadReturns, reloadSuppliers, reloadInv]);

  const [poSearch, setPoSearch] = useState('');
  const [poStatusFilter, setPoStatusFilter] = useState('all');
  const [poModalOpen, setPoModalOpen] = useState(false);
  const [receiveTarget, setReceiveTarget] = useState<PurchaseOrder | null>(null);
  const [printGrn, setPrintGrn] = useState<GoodsReceivedNote | null>(null);

  const [supModalOpen, setSupModalOpen] = useState(false);
  const [editingSupplier, setEditingSupplier] = useState<Supplier | null>(null);

  const [retModalOpen, setRetModalOpen] = useState(false);
  const [retPoNumber, setRetPoNumber] = useState('');
  const [retItemId, setRetItemId] = useState('');
  const [retQty, setRetQty] = useState('1');
  const [retReason, setRetReason] = useState('');
  const [retError, setRetError] = useState<string | null>(null);

  const filteredPOs = useMemo(() => {
    const q = poSearch.trim().toLowerCase();
    return purchases.filter((po) => {
      if (poStatusFilter !== 'all' && po.status !== poStatusFilter) return false;
      if (q) {
        return (
          po.poNumber.toLowerCase().includes(q) ||
          po.supplierName.toLowerCase().includes(q) ||
          po.itemsSummary.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [purchases, poSearch, poStatusFilter]);

  const handleConfirmPo = async (po: PurchaseOrder) => {
    await inventoryService.confirmPurchaseOrder(po.id);
    addToast({ title: `${po.poNumber} confirmed`, variant: 'success' });
    reloadAll();
  };

  const handleCancelPo = async (po: PurchaseOrder) => {
    try {
      await inventoryService.cancelPurchaseOrder(po.id);
      addToast({ title: `${po.poNumber} cancelled` });
      reloadAll();
    } catch (err) {
      addToast({
        title: 'Cannot cancel PO',
        description: err instanceof Error ? err.message : 'Error',
        variant: 'error',
      });
    }
  };

  const handleCreateReturn = async (e: React.FormEvent) => {
    e.preventDefault();
    setRetError(null);
    try {
      const ret = await inventoryService.createPurchaseReturn({
        poNumber: retPoNumber,
        itemId: retItemId,
        quantity: Number(retQty) || 0,
        reason: retReason,
      });
      addToast({ title: `Return ${ret.returnNumber} created`, variant: 'success' });
      setRetModalOpen(false);
      reloadAll();
    } catch (err) {
      setRetError(err instanceof Error ? err.message : 'Failed to create return.');
    }
  };

  const poColumns: ColumnDef<PurchaseOrder>[] = [
    { key: 'po', header: 'PO #', cell: (r) => <span className="font-semibold">{r.poNumber}</span> },
    { key: 'sup', header: 'Supplier', cell: (r) => <span className="font-medium">{r.supplierName}</span> },
    { key: 'items', header: 'Items Summary', cell: (r) => <span className="text-xs text-[#57534E]">{r.itemsSummary}</span> },
    { key: 'date', header: 'Date', cell: (r) => <span className="text-xs text-[#78716C]">{r.date}</span> },
    { key: 'total', header: 'Total', cell: (r) => <span className="font-semibold tabular-nums">{formatINR(r.totalAmount, true)}</span> },
    { key: 'status', header: 'Status', cell: (r) => <StatusBadge status={r.status} /> },
    {
      key: 'actions',
      header: 'Actions',
      cell: (r) => (
        <div className="flex flex-wrap gap-1.5">
          {r.status === 'draft' && (
            <Button size="sm" onClick={() => handleConfirmPo(r)}>
              Confirm
            </Button>
          )}
          {(r.status === 'ordered' || r.status === 'partially-received') && (
            <Button size="sm" onClick={() => setReceiveTarget(r)}>
              <PackageCheck className="h-3.5 w-3.5" />
              Receive (GRN)
            </Button>
          )}
          {(r.status === 'draft' || r.status === 'ordered') && (
            <Button size="sm" variant="outline" onClick={() => handleCancelPo(r)}>
              <XCircle className="h-3.5 w-3.5 text-red-700" />
            </Button>
          )}
        </div>
      ),
    },
  ];

  const grnColumns: ColumnDef<GoodsReceivedNote>[] = [
    { key: 'grn', header: 'GRN #', cell: (r) => <span className="font-mono text-xs font-semibold">{r.grnNumber}</span> },
    { key: 'po', header: 'PO #', cell: (r) => <span className="text-xs">{r.poNumber}</span> },
    { key: 'sup', header: 'Supplier', cell: (r) => <span className="font-medium">{r.supplierName}</span> },
    { key: 'items', header: 'Lines', cell: (r) => <span className="text-xs">{r.items.length} item(s)</span> },
    { key: 'time', header: 'Received At', cell: (r) => <span className="text-xs text-[#78716C]">{formatDateTime(r.receivedAt)}</span> },
    {
      key: 'action',
      header: 'Reprint',
      cell: (r) => (
        <Button size="sm" variant="outline" onClick={() => setPrintGrn(r)}>
          <Printer className="h-3.5 w-3.5" />
          View / Print
        </Button>
      ),
    },
  ];

  const returnColumns: ColumnDef<PurchaseReturn>[] = [
    { key: 'ret', header: 'Return #', cell: (r) => <span className="font-semibold">{r.returnNumber}</span> },
    { key: 'po', header: 'PO #', cell: (r) => <span className="text-xs text-[#57534E]">{r.poNumber}</span> },
    { key: 'sup', header: 'Supplier', cell: (r) => <span className="font-medium">{r.supplierName}</span> },
    { key: 'reason', header: 'Reason', cell: (r) => <span className="text-xs text-[#57534E]">{r.reason}</span> },
    { key: 'amt', header: 'Credit Amount', cell: (r) => <span className="font-semibold tabular-nums">{formatINR(r.creditAmount, true)}</span> },
    { key: 'status', header: 'Status', cell: (r) => <StatusBadge status={r.status} /> },
    {
      key: 'actions',
      header: 'Actions',
      cell: (r) => (
        <div className="flex gap-1.5">
          {(r.status === 'draft' || r.status === 'pending') && (
            <Button
              size="sm"
              variant="outline"
              onClick={async () => {
                await inventoryService.approvePurchaseReturn(r.id);
                addToast({ title: `${r.returnNumber} approved`, variant: 'success' });
                reloadAll();
              }}
            >
              Approve
            </Button>
          )}
          {r.status === 'approved' && (
            <Button
              size="sm"
              onClick={async () => {
                await inventoryService.completePurchaseReturn(r.id);
                addToast({ title: `${r.returnNumber} completed & stock reduced`, variant: 'success' });
                reloadAll();
              }}
            >
              Complete Return
            </Button>
          )}
        </div>
      ),
    },
  ];

  const supColumns: ColumnDef<Supplier>[] = [
    { key: 'name', header: 'Supplier Name', cell: (r) => <span className="font-semibold">{r.name}</span> },
    { key: 'cat', header: 'Category', cell: (r) => <span className="text-xs">{r.category}</span> },
    { key: 'contact', header: 'Contact', cell: (r) => <span className="text-xs text-[#57534E]">{r.contactPerson} • {r.phone}</span> },
    { key: 'gstin', header: 'GSTIN (Demo)', cell: (r) => <span className="font-mono text-xs">{r.gstin}</span> },
    { key: 'bal', header: 'Payable', cell: (r) => <span className="font-semibold tabular-nums">{formatINR(r.outstandingBalance)}</span> },
    { key: 'status', header: 'Status', cell: (r) => <StatusBadge status={r.isActive === false ? 'inactive' : 'active'} /> },
    {
      key: 'actions',
      header: 'Actions',
      cell: (r) => (
        <div className="flex gap-1.5">
          <Button
            size="sm"
            variant="outline"
            onClick={() => {
              setEditingSupplier(r);
              setSupModalOpen(true);
            }}
          >
            <Pencil className="h-3.5 w-3.5" />
          </Button>
          {r.isActive !== false && (
            <Button
              size="sm"
              variant="outline"
              onClick={async () => {
                await inventoryService.deactivateSupplier(r.id);
                addToast({ title: `Deactivated ${r.name}` });
                reloadAll();
              }}
            >
              Deactivate
            </Button>
          )}
        </div>
      ),
    },
  ];

  const totalPurchased = purchases
    .filter((p) => p.status !== 'cancelled')
    .reduce((s, p) => s + p.totalAmount, 0);
  const totalReturned = returns
    .filter((r) => r.status === 'returned' || r.status === 'credited')
    .reduce((s, r) => s + r.creditAmount, 0);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Purchases, GRN, Returns & Suppliers"
        description="Purchase orders, goods received notes, purchase returns, and vendor directory (Demo)."
        breadcrumbs={[{ label: 'Manager', to: '/manager/dashboard' }, { label: 'Purchases' }]}
        actions={
          <Button onClick={() => setPoModalOpen(true)}>
            <Plus className="h-4 w-4" />
            New Purchase Order
          </Button>
        }
      />

      <Tabs defaultValue="orders">
        <TabsList className="flex-wrap h-auto">
          <TabsTrigger value="orders">Purchase Orders ({purchases.length})</TabsTrigger>
          <TabsTrigger value="grn">GRN / Inward ({grns.length})</TabsTrigger>
          <TabsTrigger value="returns">Purchase Returns ({returns.length})</TabsTrigger>
          <TabsTrigger value="suppliers">Suppliers ({suppliers.length})</TabsTrigger>
          <TabsTrigger value="reports">Purchase Reports</TabsTrigger>
        </TabsList>

        <TabsContent value="orders" className="space-y-4">
          <SearchFilterBar
            search={poSearch}
            onSearchChange={setPoSearch}
            placeholder="Search by PO #, supplier, or items..."
            filters={
              <select
                aria-label="Filter PO status"
                value={poStatusFilter}
                onChange={(e) => setPoStatusFilter(e.target.value)}
                className="h-9 rounded-lg border border-[#D6D3D1] bg-white px-2.5 text-xs"
              >
                <option value="all">All Statuses</option>
                <option value="draft">Draft</option>
                <option value="ordered">Ordered</option>
                <option value="partially-received">Partially Received</option>
                <option value="received">Received</option>
                <option value="cancelled">Cancelled</option>
              </select>
            }
          />
          <DataTable data={filteredPOs} columns={poColumns} keyExtractor={(r) => r.id} loading={poLoading} />
        </TabsContent>

        <TabsContent value="grn">
          <DataTable
            data={grns}
            columns={grnColumns}
            keyExtractor={(r) => r.id}
            loading={grnLoading}
            emptyTitle="No GRNs generated yet"
            emptyDescription="Receive an Ordered purchase order to generate a Goods Received Note."
          />
        </TabsContent>

        <TabsContent value="returns" className="space-y-4">
          <div className="flex justify-end">
            <Button
              size="sm"
              onClick={() => {
                setRetPoNumber(purchases[0]?.poNumber ?? '');
                setRetItemId(inventoryItems[0]?.id ?? '');
                setRetQty('1');
                setRetReason('');
                setRetError(null);
                setRetModalOpen(true);
              }}
            >
              <Plus className="h-4 w-4" />
              Create Purchase Return
            </Button>
          </div>
          <DataTable data={returns} columns={returnColumns} keyExtractor={(r) => r.id} loading={retLoading} />
        </TabsContent>

        <TabsContent value="suppliers" className="space-y-4">
          <div className="flex justify-end">
            <Button
              size="sm"
              onClick={() => {
                setEditingSupplier(null);
                setSupModalOpen(true);
              }}
            >
              <Plus className="h-4 w-4" />
              Add Supplier
            </Button>
          </div>
          <DataTable data={suppliers} columns={supColumns} keyExtractor={(r) => r.id} loading={supLoading} />
        </TabsContent>

        <TabsContent value="reports">
          <Card className="kot-print-area">
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle>Purchase &amp; Return Summary Report (Demo)</CardTitle>
              <Button size="sm" variant="outline" onClick={() => window.print()}>
                <Printer className="h-3.5 w-3.5" />
                Print Report
              </Button>
            </CardHeader>
            <CardContent className="grid gap-3 sm:grid-cols-3 text-xs">
              <div className="rounded-lg border border-[#E7E5E4] bg-[#FAF8F5] p-3">
                <p className="text-[#78716C]">Total Purchased (Active POs)</p>
                <p className="mt-1 text-lg font-bold tabular-nums">{formatINR(totalPurchased, true)}</p>
              </div>
              <div className="rounded-lg border border-[#E7E5E4] bg-[#FAF8F5] p-3">
                <p className="text-[#78716C]">Completed Purchase Returns</p>
                <p className="mt-1 text-lg font-bold tabular-nums">{formatINR(totalReturned, true)}</p>
              </div>
              <div className="rounded-lg border border-[#E7E5E4] bg-[#FAF8F5] p-3">
                <p className="text-[#78716C]">Total GRNs Recorded</p>
                <p className="mt-1 text-lg font-bold tabular-nums">{grns.length}</p>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      <PurchaseOrderFormDialog
        open={poModalOpen}
        onOpenChange={setPoModalOpen}
        suppliers={suppliers}
        inventoryItems={inventoryItems}
        onSuccess={reloadAll}
      />

      <ReceiveGrnDialog
        po={receiveTarget}
        onClose={() => setReceiveTarget(null)}
        onReceived={() => reloadAll()}
      />

      <SupplierFormDialog
        open={supModalOpen}
        onOpenChange={setSupModalOpen}
        editingSupplier={editingSupplier}
        onSuccess={reloadAll}
      />

      {/* Printable GRN View */}
      <Dialog open={!!printGrn} onOpenChange={(o) => !o && setPrintGrn(null)}>
        <DialogContent className="max-w-md">
          {printGrn && (
            <>
              <DialogHeader>
                <DialogTitle>Goods Received Note ({printGrn.grnNumber})</DialogTitle>
                <DialogDescription>
                  PO {printGrn.poNumber} • {printGrn.supplierName}
                </DialogDescription>
              </DialogHeader>
              <div className="kot-print-area space-y-2 rounded-lg border border-[#E7E5E4] bg-[#FAF8F5] p-3 text-xs">
                <p className="text-[#78716C]">Received: {formatDateTime(printGrn.receivedAt)}</p>
                {printGrn.items.map((l) => (
                  <div key={l.itemId} className="flex justify-between border-t border-[#E7E5E4] pt-1.5">
                    <span>{l.itemName}</span>
                    <span className="font-semibold">
                      Accepted: {l.acceptedQty} • Rejected: {l.rejectedQty} ({l.purchaseUnit})
                    </span>
                  </div>
                ))}
              </div>
              <div className="flex justify-end gap-2">
                <Button variant="outline" onClick={() => setPrintGrn(null)}>
                  Close
                </Button>
                <Button onClick={() => window.print()}>
                  <Printer className="h-3.5 w-3.5" />
                  Print GRN
                </Button>
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>

      {/* Create Purchase Return Dialog */}
      <Dialog open={retModalOpen} onOpenChange={setRetModalOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Create Purchase Return</DialogTitle>
            <DialogDescription>
              Stock reduces only when the return is Approved and Completed.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleCreateReturn} className="space-y-3 text-xs">
            {retError && (
              <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-red-800">
                {retError}
              </p>
            )}
            <div>
              <label className="mb-1 block font-medium text-[#57534E]">Purchase Order #</label>
              <select
                value={retPoNumber}
                onChange={(e) => setRetPoNumber(e.target.value)}
                className="h-9 w-full rounded-lg border border-[#D6D3D1] bg-white px-2.5 text-xs"
              >
                {purchases.map((p) => (
                  <option key={p.id} value={p.poNumber}>
                    {p.poNumber} — {p.supplierName}
                  </option>
                ))}
              </select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block font-medium text-[#57534E]">Item</label>
                <select
                  value={retItemId}
                  onChange={(e) => setRetItemId(e.target.value)}
                  className="h-9 w-full rounded-lg border border-[#D6D3D1] bg-white px-2.5 text-xs"
                >
                  {inventoryItems.map((i) => (
                    <option key={i.id} value={i.id}>
                      {i.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block font-medium text-[#57534E]">Return Quantity</label>
                <Input
                  type="number"
                  min={1}
                  value={retQty}
                  onChange={(e) => setRetQty(e.target.value)}
                />
              </div>
            </div>
            <div>
              <label className="mb-1 block font-medium text-[#57534E]">Reason *</label>
              <Input
                required
                value={retReason}
                onChange={(e) => setRetReason(e.target.value)}
                placeholder="Damaged / expired / short weight..."
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="outline" onClick={() => setRetModalOpen(false)}>
                Cancel
              </Button>
              <Button type="submit">Create Return</Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
