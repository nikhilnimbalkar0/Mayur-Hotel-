import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowLeftRight,
  History,
  Pencil,
  Plus,
  Printer,
  ShoppingBag,
  Sliders,
} from 'lucide-react';
import { PageHeader } from '@/components/common/PageHeader';
import { SearchFilterBar } from '@/components/common/SearchFilterBar';
import { DataTable, type ColumnDef } from '@/components/data-display/DataTable';
import { StatusBadge } from '@/components/data-display/StatusBadge';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { InventoryItemFormDialog } from '@/features/inventory/components/InventoryItemFormDialog';
import { InventorySummaryCards } from '@/features/inventory/components/InventorySummaryCards';
import { ItemHistoryDrawer } from '@/features/inventory/components/ItemHistoryDrawer';
import { KitchenTransferDialog } from '@/features/inventory/components/KitchenTransferDialog';
import { RecipeMappingTab } from '@/features/inventory/components/RecipeMappingTab';
import { StockAdjustmentDialog } from '@/features/inventory/components/StockAdjustmentDialog';
import {
  filterAndSortInventory,
  getInventoryStatus,
  getSuggestedReorderQty,
  type InventoryFilters,
  type InventoryStockStatus,
} from '@/features/inventory/utils';
import { PurchaseOrderFormDialog } from '@/features/purchases/components/PurchaseOrderFormDialog';
import { useAsyncData } from '@/hooks/useAsyncData';
import { inventoryService } from '@/services';
import type {
  InventoryItem,
  InventorySummary,
  KitchenStockTransfer,
  StockMovement,
} from '@/types';
import { cn } from '@/utils/cn';
import { formatDateTime, formatINR } from '@/utils/format';

const INITIAL_SUMMARY: InventorySummary = {
  totalItems: 0,
  totalStockValue: 0,
  lowStockCount: 0,
  outOfStockCount: 0,
  todayInwardCount: 0,
  todayOutwardCount: 0,
  pendingPurchaseOrders: 0,
  pendingPurchaseReturns: 0,
};

const PAGE_SIZE = 10;

export function InventoryPage() {
  const fetchItems = useCallback(() => inventoryService.getInventoryItems(), []);
  const fetchSummary = useCallback(() => inventoryService.getInventorySummary(), []);
  const fetchCats = useCallback(() => inventoryService.getInventoryCategories(), []);
  const fetchSuppliers = useCallback(() => inventoryService.getSuppliers(), []);
  const fetchMovements = useCallback(() => inventoryService.getStockMovements(), []);
  const fetchTransfers = useCallback(() => inventoryService.getKitchenStockTransfers(), []);

  const { data: items, loading, reload: reloadItems } = useAsyncData(fetchItems, []);
  const { data: summary, reload: reloadSummary } = useAsyncData(fetchSummary, INITIAL_SUMMARY);
  const { data: categories, reload: reloadCats } = useAsyncData(fetchCats, []);
  const { data: suppliers } = useAsyncData(fetchSuppliers, []);
  const { data: movements, loading: movLoading, reload: reloadMov } = useAsyncData(fetchMovements, []);
  const { data: transfers, loading: trfLoading, reload: reloadTrf } = useAsyncData(fetchTransfers, []);

  const reloadAll = useCallback(() => {
    reloadItems();
    reloadSummary();
    reloadCats();
    reloadMov();
    reloadTrf();
  }, [reloadItems, reloadSummary, reloadCats, reloadMov, reloadTrf]);

  const [filters, setFilters] = useState<InventoryFilters>({
    search: '',
    category: 'all',
    supplierId: 'all',
    status: 'all',
    sortBy: 'name',
  });
  const [page, setPage] = useState(1);

  const [itemModalOpen, setItemModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<InventoryItem | null>(null);
  const [adjustTarget, setAdjustTarget] = useState<InventoryItem | null>(null);
  const [historyTarget, setHistoryTarget] = useState<InventoryItem | null>(null);
  const [transferOpen, setTransferOpen] = useState(false);
  const [poPrefillItem, setPoPrefillItem] = useState<InventoryItem | null>(null);
  const [poModalOpen, setPoModalOpen] = useState(false);

  const filtered = useMemo(() => filterAndSortInventory(items, filters), [items, filters]);
  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  useEffect(() => {
    if (page > totalPages) setPage(1);
  }, [page, totalPages]);

  const paged = useMemo(() => {
    const start = (page - 1) * PAGE_SIZE;
    return filtered.slice(start, start + PAGE_SIZE);
  }, [filtered, page]);

  const lowAndOutItems = useMemo(
    () =>
      items.filter((i) => {
        const st = getInventoryStatus(i);
        return st === 'low-stock' || st === 'out-of-stock';
      }),
    [items]
  );

  const itemColumns: ColumnDef<InventoryItem>[] = [
    {
      key: 'name',
      header: 'Item',
      cell: (r) => (
        <div>
          <p className="font-semibold text-[#1C1917]">{r.name}</p>
          <p className="text-[11px] text-[#78716C]">
            <span className="font-mono">{r.sku}</span> • {r.category}
          </p>
        </div>
      ),
    },
    {
      key: 'stock',
      header: 'Stock (Store / Kitchen)',
      cell: (r) => (
        <div>
          <p className="font-semibold tabular-nums">
            {r.currentStock} {r.unit}
          </p>
          <p className="text-[10px] text-[#78716C] tabular-nums">
            Store: {r.locationStock?.store ?? r.currentStock} • Kitchen:{' '}
            {r.locationStock?.kitchen ?? 0}
          </p>
        </div>
      ),
    },
    {
      key: 'min',
      header: 'Min / Reorder',
      cell: (r) => (
        <span className="text-xs tabular-nums text-[#57534E]">
          {r.reorderLevel} / {r.reorderQuantity ?? r.reorderLevel * 2} {r.unit}
        </span>
      ),
    },
    {
      key: 'value',
      header: 'Avg Cost / Value',
      cell: (r) => (
        <div>
          <p className="font-semibold tabular-nums">
            {formatINR(r.currentStock * r.unitCost, true)}
          </p>
          <p className="text-[10px] text-[#78716C] tabular-nums">
            {formatINR(r.unitCost)}/{r.unit}
          </p>
        </div>
      ),
    },
    {
      key: 'supplier',
      header: 'Preferred Supplier',
      cell: (r) => <span className="text-xs text-[#57534E]">{r.supplierName}</span>,
    },
    {
      key: 'status',
      header: 'Status',
      cell: (r) => <StatusBadge status={getInventoryStatus(r)} />,
    },
    {
      key: 'actions',
      header: 'Actions',
      cell: (r) => (
        <div className="flex flex-wrap gap-1.5" onClick={(e) => e.stopPropagation()}>
          <Button
            size="sm"
            variant="outline"
            onClick={() => {
              setEditingItem(r);
              setItemModalOpen(true);
            }}
            aria-label={`Edit ${r.name}`}
          >
            <Pencil className="h-3.5 w-3.5" />
          </Button>
          <Button size="sm" variant="outline" onClick={() => setAdjustTarget(r)}>
            <Sliders className="h-3.5 w-3.5" />
            Adjust
          </Button>
          <Button
            size="sm"
            variant="outline"
            onClick={() => setHistoryTarget(r)}
            aria-label={`History for ${r.name}`}
          >
            <History className="h-3.5 w-3.5" />
          </Button>
        </div>
      ),
    },
  ];

  const movementColumns: ColumnDef<StockMovement>[] = [
    { key: 'time', header: 'Time', cell: (r) => <span className="text-xs text-[#78716C]">{formatDateTime(r.timestamp)}</span> },
    { key: 'item', header: 'Item', cell: (r) => <span className="font-medium">{r.itemName}</span> },
    { key: 'type', header: 'Movement', cell: (r) => <span className="text-xs font-medium">{r.movementType}</span> },
    { key: 'loc', header: 'Location', cell: (r) => <span className="text-xs capitalize">{r.location}</span> },
    {
      key: 'qty',
      header: 'Qty',
      cell: (r) => (
        <Badge variant={r.direction === 'in' ? 'success' : 'warning'}>
          {r.direction === 'in' ? '+' : '-'}
          {r.quantityBase}
        </Badge>
      ),
    },
    { key: 'bal', header: 'Prev → New', cell: (r) => <span className="text-xs tabular-nums">{r.previousStock} → {r.newStock}</span> },
    { key: 'ref', header: 'Reference', cell: (r) => <span className="font-mono text-xs">{r.referenceDoc}</span> },
  ];

  const transferColumns: ColumnDef<KitchenStockTransfer>[] = [
    { key: 'num', header: 'Transfer #', cell: (r) => <span className="font-mono text-xs font-semibold">{r.transferNumber}</span> },
    { key: 'dir', header: 'Type', cell: (r) => <Badge variant={r.direction === 'inward' ? 'info' : 'default'} className="capitalize">{r.direction}</Badge> },
    { key: 'item', header: 'Item', cell: (r) => <span className="font-medium">{r.itemName}</span> },
    { key: 'qty', header: 'Quantity', cell: (r) => <span className="font-semibold tabular-nums">{r.quantity} {r.unit}</span> },
    { key: 'route', header: 'From → To', cell: (r) => <span className="text-xs capitalize">{r.fromLocation} → {r.toLocation}</span> },
    { key: 'time', header: 'Time', cell: (r) => <span className="text-xs text-[#78716C]">{formatDateTime(r.timestamp)}</span> },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Inventory Management"
        description="Stock items, unit conversions, kitchen inward/outward transfers, adjustments, and movement ledger (Demo)."
        breadcrumbs={[{ label: 'Manager', to: '/manager/dashboard' }, { label: 'Inventory' }]}
        actions={
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" onClick={() => setTransferOpen(true)}>
              <ArrowLeftRight className="h-4 w-4" />
              Kitchen Transfer
            </Button>
            <Button
              onClick={() => {
                setEditingItem(null);
                setItemModalOpen(true);
              }}
            >
              <Plus className="h-4 w-4" />
              Add Item
            </Button>
          </div>
        }
      />

      <InventorySummaryCards summary={summary} />

      <Tabs defaultValue="items">
        <TabsList className="flex-wrap h-auto">
          <TabsTrigger value="items">Stock Items ({items.length})</TabsTrigger>
          <TabsTrigger value="alerts">Low Stock &amp; Reorder ({lowAndOutItems.length})</TabsTrigger>
          <TabsTrigger value="transfers">Kitchen Transfers ({transfers.length})</TabsTrigger>
          <TabsTrigger value="ledger">Movement Ledger ({movements.length})</TabsTrigger>
          <TabsTrigger value="recipes">Recipe Mapping</TabsTrigger>
          <TabsTrigger value="reports">Valuation Report</TabsTrigger>
        </TabsList>

        <TabsContent value="items" className="space-y-4">
          {/* Configurable Category Tabs */}
          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => {
                setFilters((f) => ({ ...f, category: 'all' }));
                setPage(1);
              }}
              className={cn(
                'rounded-full px-3 py-1.5 text-xs font-medium cursor-pointer',
                filters.category === 'all'
                  ? 'bg-[#9A3412] text-white'
                  : 'border border-[#E7E5E4] bg-white text-[#57534E] hover:bg-[#F3F0EA]'
              )}
            >
              All Items
            </button>
            {categories.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => {
                  setFilters((f) => ({ ...f, category: cat }));
                  setPage(1);
                }}
                className={cn(
                  'rounded-full px-3 py-1.5 text-xs font-medium cursor-pointer',
                  filters.category === cat
                    ? 'bg-[#9A3412] text-white'
                    : 'border border-[#E7E5E4] bg-white text-[#57534E] hover:bg-[#F3F0EA]'
                )}
              >
                {cat}
              </button>
            ))}
          </div>

          <SearchFilterBar
            search={filters.search}
            onSearchChange={(search) => {
              setFilters((f) => ({ ...f, search }));
              setPage(1);
            }}
            placeholder="Search by item name, SKU, or category..."
            filters={
              <div className="flex flex-wrap gap-2">
                <select
                  aria-label="Filter by supplier"
                  value={filters.supplierId}
                  onChange={(e) => setFilters((f) => ({ ...f, supplierId: e.target.value }))}
                  className="h-9 rounded-lg border border-[#D6D3D1] bg-white px-2.5 text-xs"
                >
                  <option value="all">All Suppliers</option>
                  {suppliers.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
                <select
                  aria-label="Filter by stock status"
                  value={filters.status}
                  onChange={(e) =>
                    setFilters((f) => ({
                      ...f,
                      status: e.target.value as 'all' | InventoryStockStatus,
                    }))
                  }
                  className="h-9 rounded-lg border border-[#D6D3D1] bg-white px-2.5 text-xs"
                >
                  <option value="all">All Statuses</option>
                  <option value="in-stock">In Stock</option>
                  <option value="low-stock">Low Stock</option>
                  <option value="out-of-stock">Out of Stock</option>
                  <option value="inactive">Inactive</option>
                </select>
                <select
                  aria-label="Sort inventory"
                  value={filters.sortBy}
                  onChange={(e) =>
                    setFilters((f) => ({
                      ...f,
                      sortBy: e.target.value as InventoryFilters['sortBy'],
                    }))
                  }
                  className="h-9 rounded-lg border border-[#D6D3D1] bg-white px-2.5 text-xs"
                >
                  <option value="name">Sort: Name</option>
                  <option value="stock-asc">Sort: Stock (Low–High)</option>
                  <option value="stock-desc">Sort: Stock (High–Low)</option>
                  <option value="value-desc">Sort: Stock Value</option>
                </select>
              </div>
            }
          />

          <DataTable
            data={paged}
            columns={itemColumns}
            keyExtractor={(r) => r.id}
            loading={loading}
            onRowClick={(r) => setHistoryTarget(r)}
          />

          {filtered.length > PAGE_SIZE && (
            <div className="flex items-center justify-between text-xs text-[#57534E]">
              <span>
                Showing {(page - 1) * PAGE_SIZE + 1}–{Math.min(page * PAGE_SIZE, filtered.length)}{' '}
                of {filtered.length} items
              </span>
              <div className="flex gap-2">
                <Button size="sm" variant="outline" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
                  Previous
                </Button>
                <Button size="sm" variant="outline" disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)}>
                  Next
                </Button>
              </div>
            </div>
          )}
        </TabsContent>

        <TabsContent value="alerts">
          <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
            {lowAndOutItems.map((item) => {
              const suggested = getSuggestedReorderQty(item);
              return (
                <Card key={item.id} className="p-4 space-y-2.5 text-xs">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="font-semibold text-sm text-[#1C1917]">{item.name}</p>
                      <p className="text-[11px] text-[#78716C]">{item.supplierName}</p>
                    </div>
                    <StatusBadge status={getInventoryStatus(item)} />
                  </div>
                  <div className="flex justify-between text-[#57534E]">
                    <span>Current: <strong>{item.currentStock} {item.unit}</strong></span>
                    <span>Min: {item.reorderLevel} {item.unit}</span>
                  </div>
                  <div className="flex items-center justify-between pt-2 border-t border-[#F3F0EA]">
                    <span>Suggested Reorder: <strong>{suggested} {item.unit}</strong></span>
                    <Button
                      size="sm"
                      onClick={() => {
                        setPoPrefillItem(item);
                        setPoModalOpen(true);
                      }}
                    >
                      <ShoppingBag className="h-3.5 w-3.5" />
                      Create PO
                    </Button>
                  </div>
                </Card>
              );
            })}
          </div>
        </TabsContent>

        <TabsContent value="transfers">
          <DataTable
            data={transfers}
            columns={transferColumns}
            keyExtractor={(r) => r.id}
            loading={trfLoading}
            emptyTitle="No kitchen transfers recorded"
            emptyDescription="Use Kitchen Transfer to move stock between Main Store and Kitchen."
          />
        </TabsContent>

        <TabsContent value="ledger">
          <DataTable
            data={movements}
            columns={movementColumns}
            keyExtractor={(r) => r.id}
            loading={movLoading}
          />
        </TabsContent>

        <TabsContent value="recipes">
          <RecipeMappingTab inventoryItems={items} />
        </TabsContent>

        <TabsContent value="reports">
          <Card className="kot-print-area">
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle>Inventory Stock Valuation Report (Demo)</CardTitle>
              <Button size="sm" variant="outline" onClick={() => window.print()}>
                <Printer className="h-3.5 w-3.5" />
                Print Report
              </Button>
            </CardHeader>
            <CardContent className="space-y-4 text-xs">
              <div className="grid gap-3 sm:grid-cols-3">
                <div className="rounded-lg bg-[#FAF8F5] p-3 border border-[#E7E5E4]">
                  <p className="text-[#78716C]">Total Valuation</p>
                  <p className="mt-1 text-lg font-bold tabular-nums">
                    {formatINR(summary.totalStockValue, true)}
                  </p>
                </div>
                <div className="rounded-lg bg-amber-50 p-3 border border-amber-200">
                  <p className="text-amber-900">Low Stock Items</p>
                  <p className="mt-1 text-lg font-bold text-amber-900 tabular-nums">
                    {summary.lowStockCount}
                  </p>
                </div>
                <div className="rounded-lg bg-red-50 p-3 border border-red-200">
                  <p className="text-red-900">Out of Stock Items</p>
                  <p className="mt-1 text-lg font-bold text-red-900 tabular-nums">
                    {summary.outOfStockCount}
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      <InventoryItemFormDialog
        open={itemModalOpen}
        onOpenChange={setItemModalOpen}
        editingItem={editingItem}
        categories={categories}
        suppliers={suppliers}
        onSuccess={reloadAll}
      />

      <StockAdjustmentDialog
        item={adjustTarget}
        onClose={() => setAdjustTarget(null)}
        onSuccess={reloadAll}
      />

      <ItemHistoryDrawer item={historyTarget} onClose={() => setHistoryTarget(null)} />

      <KitchenTransferDialog
        open={transferOpen}
        onOpenChange={setTransferOpen}
        items={items}
        onSuccess={reloadAll}
      />

      <PurchaseOrderFormDialog
        open={poModalOpen}
        onOpenChange={setPoModalOpen}
        suppliers={suppliers}
        inventoryItems={items}
        prefillItem={poPrefillItem}
        onSuccess={reloadAll}
      />
    </div>
  );
}
