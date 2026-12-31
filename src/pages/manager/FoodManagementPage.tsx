import { useCallback, useEffect, useMemo, useState } from 'react';
import { Eye, Pencil, Plus, Trash2 } from 'lucide-react';
import { DietaryBadge } from '@/components/common/DietaryBadge';
import { PageHeader } from '@/components/common/PageHeader';
import { SearchFilterBar } from '@/components/common/SearchFilterBar';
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
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { CategoryManagementTab } from '@/features/food/components/CategoryManagementTab';
import { FoodDetailDialog } from '@/features/food/components/FoodDetailDialog';
import { FoodFormDialog } from '@/features/food/components/FoodFormDialog';
import { FoodImagePreview } from '@/features/food/components/FoodImagePreview';
import { FoodSummaryCards } from '@/features/food/components/FoodSummaryCards';
import {
  calculateFoodSummary,
  filterAndSortFoodItems,
  type FoodListFilters,
  type FoodSortKey,
} from '@/features/food/utils';
import { useAsyncData } from '@/hooks/useAsyncData';
import { foodService } from '@/services';
import { useUIStore } from '@/stores/useUIStore';
import type { DietaryType, FoodItem } from '@/types';
import { cn } from '@/utils/cn';
import { formatINR } from '@/utils/format';

const PAGE_SIZE = 10;

export function FoodManagementPage() {
  const addToast = useUIStore((s) => s.addToast);
  const fetchItems = useCallback(() => foodService.getFoodItems(), []);
  const fetchCats = useCallback(() => foodService.getCategories(), []);

  const { data: items, loading, reload: reloadItems } = useAsyncData(fetchItems, []);
  const { data: categories, loading: catsLoading, reload: reloadCats } = useAsyncData(fetchCats, []);

  const reloadAll = useCallback(() => {
    reloadItems();
    reloadCats();
  }, [reloadItems, reloadCats]);

  const [filters, setFilters] = useState<FoodListFilters>({
    search: '',
    categoryId: 'all',
    dietary: 'all',
    availability: 'all',
    activeStatus: 'all',
    sortBy: 'name',
  });
  const [page, setPage] = useState(1);

  const [formOpen, setFormOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<FoodItem | null>(null);
  const [detailItem, setDetailItem] = useState<FoodItem | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<FoodItem | null>(null);

  const summary = useMemo(() => calculateFoodSummary(items, categories), [items, categories]);
  const filteredItems = useMemo(() => filterAndSortFoodItems(items, filters), [items, filters]);

  const totalPages = Math.max(1, Math.ceil(filteredItems.length / PAGE_SIZE));
  useEffect(() => {
    if (page > totalPages) setPage(1);
  }, [page, totalPages]);

  const pagedItems = useMemo(() => {
    const start = (page - 1) * PAGE_SIZE;
    return filteredItems.slice(start, start + PAGE_SIZE);
  }, [filteredItems, page]);

  const handleToggleAvailability = async (item: FoodItem) => {
    await foodService.updateFoodAvailability(item.id, !item.isAvailable);
    addToast({
      title: `${item.name} marked ${item.isAvailable ? 'unavailable' : 'available'}`,
      variant: 'success',
    });
    reloadAll();
  };

  const handleToggleActive = async (item: FoodItem) => {
    await foodService.updateFoodActiveStatus(item.id, !item.isActive);
    addToast({
      title: `${item.name} ${item.isActive ? 'deactivated' : 'activated'}`,
      variant: 'success',
    });
    reloadAll();
  };

  const handleSaveFood = async (payload: Omit<FoodItem, 'id'>, editingId?: string) => {
    if (editingId) {
      await foodService.updateFoodItem(editingId, payload);
      addToast({ title: `Updated "${payload.name}"`, variant: 'success' });
    } else {
      await foodService.createFoodItem(payload);
      addToast({ title: `Created "${payload.name}"`, variant: 'success' });
    }
    reloadAll();
  };

  const handleConfirmDeleteFood = async () => {
    if (!deleteTarget) return;
    await foodService.deleteFoodItem(deleteTarget.id);
    addToast({ title: `Deleted "${deleteTarget.name}"`, variant: 'success' });
    setDeleteTarget(null);
    reloadAll();
  };

  const columns: ColumnDef<FoodItem>[] = [
    {
      key: 'name',
      header: 'Food Item',
      cell: (r) => (
        <div className="flex items-center gap-3">
          <FoodImagePreview src={r.imageUrl} alt={r.name} className="h-11 w-11 shrink-0" />
          <div>
            <div className="flex items-center gap-2">
              <DietaryBadge type={r.dietary} />
              <span className="font-semibold text-[#1C1917]">{r.name}</span>
            </div>
            <p className="text-[11px] text-[#78716C]">
              <span className="font-mono">{r.sku}</span> • {r.categoryName}
              {r.variants && r.variants.length > 0 ? ` • ${r.variants.length} variants` : ''}
              {r.addOns && r.addOns.length > 0 ? ` • ${r.addOns.length} add-ons` : ''}
            </p>
          </div>
        </div>
      ),
    },
    {
      key: 'price',
      header: 'Price & GST',
      cell: (r) => (
        <div>
          <p className="font-semibold tabular-nums">{formatINR(r.price)}</p>
          <p className="text-[11px] text-[#78716C]">
            GST {r.gstPercent}% • {r.prepTimeMinutes}m
          </p>
        </div>
      ),
    },
    {
      key: 'availability',
      header: 'Availability',
      cell: (r) => (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            handleToggleAvailability(r);
          }}
          title="Click to toggle availability"
          className="cursor-pointer"
        >
          <StatusBadge status={r.isAvailable ? 'available' : 'unavailable'} />
        </button>
      ),
    },
    {
      key: 'active',
      header: 'Catalog Status',
      cell: (r) => (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            handleToggleActive(r);
          }}
          title="Click to activate/deactivate"
          className="cursor-pointer"
        >
          <StatusBadge status={r.isActive ? 'active' : 'inactive'} />
        </button>
      ),
    },
    {
      key: 'actions',
      header: 'Actions',
      cell: (r) => (
        <div className="flex flex-wrap items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
          <Button size="sm" variant="outline" onClick={() => setDetailItem(r)} aria-label={`View ${r.name}`}>
            <Eye className="h-3.5 w-3.5" />
          </Button>
          <Button
            size="sm"
            variant="outline"
            onClick={() => {
              setEditingItem(r);
              setFormOpen(true);
            }}
          >
            <Pencil className="h-3.5 w-3.5" />
            Edit
          </Button>
          <Button
            size="sm"
            variant="outline"
            onClick={() => setDeleteTarget(r)}
            aria-label={`Delete ${r.name}`}
            className="text-red-700 hover:bg-red-50"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </Button>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Food & Category Management"
        description="Manage menu items, variants, add-ons, availability, and categories (Demo)."
        breadcrumbs={[{ label: 'Manager', to: '/manager/dashboard' }, { label: 'Food Management' }]}
        actions={
          <Button
            onClick={() => {
              setEditingItem(null);
              setFormOpen(true);
            }}
          >
            <Plus className="h-4 w-4" />
            Add Food Item
          </Button>
        }
      />

      <FoodSummaryCards summary={summary} />

      <Tabs defaultValue="items">
        <TabsList>
          <TabsTrigger value="items">Food Items ({items.length})</TabsTrigger>
          <TabsTrigger value="categories">Categories ({categories.length})</TabsTrigger>
        </TabsList>

        <TabsContent value="items" className="space-y-4">
          {/* Category Pills */}
          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => {
                setFilters((f) => ({ ...f, categoryId: 'all' }));
                setPage(1);
              }}
              className={cn(
                'rounded-full px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer',
                filters.categoryId === 'all'
                  ? 'bg-[#9A3412] text-white'
                  : 'border border-[#E7E5E4] bg-white text-[#57534E] hover:bg-[#F3F0EA]'
              )}
            >
              All Categories
            </button>
            {categories.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => {
                  setFilters((f) => ({ ...f, categoryId: cat.id }));
                  setPage(1);
                }}
                className={cn(
                  'rounded-full px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer',
                  filters.categoryId === cat.id
                    ? 'bg-[#9A3412] text-white'
                    : 'border border-[#E7E5E4] bg-white text-[#57534E] hover:bg-[#F3F0EA]'
                )}
              >
                {cat.name} ({cat.itemCount})
              </button>
            ))}
          </div>

          <SearchFilterBar
            search={filters.search}
            onSearchChange={(search) => {
              setFilters((f) => ({ ...f, search }));
              setPage(1);
            }}
            placeholder="Search by food name, SKU, or category..."
            filters={
              <div className="flex flex-wrap gap-2">
                <select
                  aria-label="Filter by dietary type"
                  value={filters.dietary}
                  onChange={(e) => {
                    setFilters((f) => ({ ...f, dietary: e.target.value as 'all' | DietaryType }));
                    setPage(1);
                  }}
                  className="h-9 rounded-lg border border-[#D6D3D1] bg-white px-2.5 text-xs"
                >
                  <option value="all">All Dietary</option>
                  <option value="veg">Vegetarian</option>
                  <option value="non-veg">Non-Vegetarian</option>
                  <option value="vegan">Vegan</option>
                  <option value="egg">Egg</option>
                </select>

                <select
                  aria-label="Filter by availability"
                  value={filters.availability}
                  onChange={(e) => {
                    setFilters((f) => ({
                      ...f,
                      availability: e.target.value as FoodListFilters['availability'],
                    }));
                    setPage(1);
                  }}
                  className="h-9 rounded-lg border border-[#D6D3D1] bg-white px-2.5 text-xs"
                >
                  <option value="all">All Availability</option>
                  <option value="available">Available</option>
                  <option value="unavailable">Unavailable</option>
                </select>

                <select
                  aria-label="Filter by active status"
                  value={filters.activeStatus}
                  onChange={(e) => {
                    setFilters((f) => ({
                      ...f,
                      activeStatus: e.target.value as FoodListFilters['activeStatus'],
                    }));
                    setPage(1);
                  }}
                  className="h-9 rounded-lg border border-[#D6D3D1] bg-white px-2.5 text-xs"
                >
                  <option value="all">Active &amp; Inactive</option>
                  <option value="active">Active Only</option>
                  <option value="inactive">Inactive Only</option>
                </select>

                <select
                  aria-label="Sort food items"
                  value={filters.sortBy}
                  onChange={(e) =>
                    setFilters((f) => ({ ...f, sortBy: e.target.value as FoodSortKey }))
                  }
                  className="h-9 rounded-lg border border-[#D6D3D1] bg-white px-2.5 text-xs"
                >
                  <option value="name">Sort: Name (A–Z)</option>
                  <option value="price-asc">Sort: Price (Low–High)</option>
                  <option value="price-desc">Sort: Price (High–Low)</option>
                  <option value="popularity">Sort: Popularity</option>
                </select>
              </div>
            }
          />

          <DataTable
            data={pagedItems}
            columns={columns}
            keyExtractor={(r) => r.id}
            loading={loading}
            emptyTitle="No food items match your filters"
            emptyDescription="Try clearing search or changing category/dietary filters."
            onRowClick={(r) => setDetailItem(r)}
          />

          {filteredItems.length > PAGE_SIZE && (
            <div className="flex items-center justify-between text-xs text-[#57534E]">
              <span>
                Showing {(page - 1) * PAGE_SIZE + 1}–
                {Math.min(page * PAGE_SIZE, filteredItems.length)} of {filteredItems.length} items
              </span>
              <div className="flex gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => p - 1)}
                >
                  Previous
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  disabled={page >= totalPages}
                  onClick={() => setPage((p) => p + 1)}
                >
                  Next
                </Button>
              </div>
            </div>
          )}
        </TabsContent>

        <TabsContent value="categories">
          <CategoryManagementTab
            categories={categories}
            loading={catsLoading}
            onReload={reloadAll}
          />
        </TabsContent>
      </Tabs>

      <FoodFormDialog
        open={formOpen}
        onOpenChange={setFormOpen}
        editingItem={editingItem}
        categories={categories}
        existingItems={items}
        onSubmit={handleSaveFood}
      />

      <FoodDetailDialog
        item={detailItem}
        onClose={() => setDetailItem(null)}
        onEdit={(item) => {
          setEditingItem(item);
          setFormOpen(true);
        }}
      />

      {/* Delete Food Confirmation */}
      <Dialog open={!!deleteTarget} onOpenChange={(open) => !open && setDeleteTarget(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete Food Item</DialogTitle>
            <DialogDescription>
              Are you sure you want to delete &ldquo;{deleteTarget?.name}&rdquo; ({deleteTarget?.sku})?
            </DialogDescription>
          </DialogHeader>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setDeleteTarget(null)}>
              Cancel
            </Button>
            <Button variant="destructive" onClick={handleConfirmDeleteFood}>
              Delete Item
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
