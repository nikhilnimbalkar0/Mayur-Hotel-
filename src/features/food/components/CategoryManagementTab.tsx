import { useMemo, useState } from 'react';
import { ArrowDown, ArrowUp, Pencil, Plus, Trash2 } from 'lucide-react';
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
import { Input } from '@/components/ui/input';
import { filterCategories, validateCategoryForm } from '@/features/food/utils';
import { foodService } from '@/services';
import { useUIStore } from '@/stores/useUIStore';
import type { FoodCategory } from '@/types';
import { FoodImagePreview } from './FoodImagePreview';

interface CategoryManagementTabProps {
  categories: FoodCategory[];
  loading: boolean;
  onReload: () => void;
}

export function CategoryManagementTab({
  categories,
  loading,
  onReload,
}: CategoryManagementTabProps) {
  const addToast = useUIStore((s) => s.addToast);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'inactive'>('all');

  const [formOpen, setFormOpen] = useState(false);
  const [editingCat, setEditingCat] = useState<FoodCategory | null>(null);
  const [catName, setCatName] = useState('');
  const [catDesc, setCatDesc] = useState('');
  const [catImageUrl, setCatImageUrl] = useState('');
  const [catOrder, setCatOrder] = useState('1');
  const [catActive, setCatActive] = useState(true);
  const [errors, setErrors] = useState<Record<string, string>>({});

  const [deleteTarget, setDeleteTarget] = useState<FoodCategory | null>(null);

  const filtered = useMemo(
    () => filterCategories(categories, search, statusFilter),
    [categories, search, statusFilter]
  );

  const openAdd = () => {
    setEditingCat(null);
    setCatName('');
    setCatDesc('');
    setCatImageUrl('');
    setCatOrder(String(categories.length + 1));
    setCatActive(true);
    setErrors({});
    setFormOpen(true);
  };

  const openEdit = (cat: FoodCategory) => {
    setEditingCat(cat);
    setCatName(cat.name);
    setCatDesc(cat.description);
    setCatImageUrl(cat.imageUrl ?? '');
    setCatOrder(String(cat.sortOrder));
    setCatActive(cat.isActive);
    setErrors({});
    setFormOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const orderNum = Number(catOrder);
    const validation = validateCategoryForm(
      { name: catName, sortOrder: orderNum },
      categories,
      editingCat?.id
    );
    if (!validation.valid) {
      setErrors(validation.errors);
      return;
    }

    try {
      if (editingCat) {
        await foodService.updateCategory(editingCat.id, {
          name: catName.trim(),
          description: catDesc.trim(),
          imageUrl: catImageUrl.trim() || undefined,
          sortOrder: orderNum,
          isActive: catActive,
        });
        addToast({ title: `Updated category "${catName.trim()}"`, variant: 'success' });
      } else {
        await foodService.createCategory({
          name: catName.trim(),
          description: catDesc.trim() || 'Menu category',
          imageUrl: catImageUrl.trim() || undefined,
          sortOrder: orderNum,
          isActive: catActive,
        });
        addToast({ title: `Created category "${catName.trim()}"`, variant: 'success' });
      }
      setFormOpen(false);
      onReload();
    } catch (err) {
      setErrors({ form: err instanceof Error ? err.message : 'Failed to save category.' });
    }
  };

  const handleToggleStatus = async (cat: FoodCategory) => {
    await foodService.updateCategoryStatus(cat.id, !cat.isActive);
    addToast({
      title: `${cat.name} ${cat.isActive ? 'deactivated' : 'activated'}`,
    });
    onReload();
  };

  const handleMoveOrder = async (cat: FoodCategory, delta: number) => {
    const nextOrder = Math.max(1, cat.sortOrder + delta);
    await foodService.updateCategory(cat.id, { sortOrder: nextOrder });
    onReload();
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    try {
      await foodService.deleteCategory(deleteTarget.id);
      addToast({ title: `Deleted category "${deleteTarget.name}"`, variant: 'success' });
      setDeleteTarget(null);
      onReload();
    } catch (err) {
      addToast({
        title: 'Cannot delete category',
        description: err instanceof Error ? err.message : 'Category has linked items.',
        variant: 'error',
      });
      setDeleteTarget(null);
    }
  };

  const columns: ColumnDef<FoodCategory>[] = [
    {
      key: 'order',
      header: 'Order',
      sortValue: (r) => r.sortOrder,
      cell: (r) => (
        <div className="flex items-center gap-1">
          <span className="w-5 font-semibold tabular-nums">{r.sortOrder}</span>
          <button
            type="button"
            aria-label={`Move ${r.name} up`}
            onClick={() => handleMoveOrder(r, -1)}
            className="rounded p-0.5 text-[#78716C] hover:bg-[#F3F0EA] cursor-pointer"
          >
            <ArrowUp className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            aria-label={`Move ${r.name} down`}
            onClick={() => handleMoveOrder(r, 1)}
            className="rounded p-0.5 text-[#78716C] hover:bg-[#F3F0EA] cursor-pointer"
          >
            <ArrowDown className="h-3.5 w-3.5" />
          </button>
        </div>
      ),
    },
    {
      key: 'name',
      header: 'Category',
      sortValue: (r) => r.name,
      cell: (r) => (
        <div className="flex items-center gap-3">
          <FoodImagePreview src={r.imageUrl} alt={r.name} className="h-10 w-10 shrink-0" />
          <div>
            <p className="font-semibold text-[#1C1917]">{r.name}</p>
            <p className="text-xs text-[#78716C] line-clamp-1">{r.description}</p>
          </div>
        </div>
      ),
    },
    {
      key: 'count',
      header: 'Items',
      sortValue: (r) => r.itemCount,
      cell: (r) => <span className="font-medium tabular-nums">{r.itemCount}</span>,
    },
    {
      key: 'status',
      header: 'Status',
      cell: (r) => <StatusBadge status={r.isActive ? 'active' : 'inactive'} />,
    },
    {
      key: 'actions',
      header: 'Actions',
      cell: (r) => (
        <div className="flex flex-wrap items-center gap-1.5">
          <Button size="sm" variant="outline" onClick={() => openEdit(r)}>
            <Pencil className="h-3.5 w-3.5" />
            Edit
          </Button>
          <Button size="sm" variant="outline" onClick={() => handleToggleStatus(r)}>
            {r.isActive ? 'Deactivate' : 'Activate'}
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
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <SearchFilterBar
          search={search}
          onSearchChange={setSearch}
          placeholder="Search categories..."
          filters={
            <select
              aria-label="Filter categories by status"
              value={statusFilter}
              onChange={(e) =>
                setStatusFilter(e.target.value as 'all' | 'active' | 'inactive')
              }
              className="h-9 rounded-lg border border-[#D6D3D1] bg-white px-3 text-xs"
            >
              <option value="all">All Statuses</option>
              <option value="active">Active Only</option>
              <option value="inactive">Inactive Only</option>
            </select>
          }
        />
        <Button onClick={openAdd}>
          <Plus className="h-4 w-4" />
          Add Category
        </Button>
      </div>

      <DataTable
        data={filtered}
        columns={columns}
        keyExtractor={(r) => r.id}
        loading={loading}
        emptyTitle="No categories found"
        emptyDescription="Create a new category or adjust your search."
      />

      {/* Add / Edit Category Dialog */}
      <Dialog open={formOpen} onOpenChange={setFormOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editingCat ? 'Edit Category' : 'Add Category'}</DialogTitle>
            <DialogDescription>
              Organize menu sections and display ordering (Demo).
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSave} className="space-y-3">
            {errors.form && (
              <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800">
                {errors.form}
              </p>
            )}
            <div>
              <label className="mb-1 block text-xs font-medium text-[#57534E]">
                Category Name *
              </label>
              <Input
                value={catName}
                onChange={(e) => setCatName(e.target.value)}
                placeholder="e.g. South Indian Specials"
              />
              {errors.name && <p className="mt-1 text-[11px] text-red-700">{errors.name}</p>}
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-[#57534E]">Description</label>
              <Input
                value={catDesc}
                onChange={(e) => setCatDesc(e.target.value)}
                placeholder="Brief category description..."
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-[#57534E]">
                  Display Order *
                </label>
                <Input
                  type="number"
                  min={1}
                  value={catOrder}
                  onChange={(e) => setCatOrder(e.target.value)}
                />
                {errors.sortOrder && (
                  <p className="mt-1 text-[11px] text-red-700">{errors.sortOrder}</p>
                )}
              </div>
              <div className="flex items-end pb-2">
                <label className="inline-flex items-center gap-2 text-xs cursor-pointer">
                  <input
                    type="checkbox"
                    checked={catActive}
                    onChange={(e) => setCatActive(e.target.checked)}
                    className="h-4 w-4 accent-[#9A3412]"
                  />
                  <span>Active Category</span>
                </label>
              </div>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-[#57534E]">
                Category Image URL (Optional)
              </label>
              <Input
                value={catImageUrl}
                onChange={(e) => setCatImageUrl(e.target.value)}
                placeholder="https://..."
              />
              {catImageUrl && (
                <FoodImagePreview
                  src={catImageUrl}
                  alt={catName || 'Category'}
                  className="mt-2 h-20 w-full"
                />
              )}
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="outline" onClick={() => setFormOpen(false)}>
                Cancel
              </Button>
              <Button type="submit">{editingCat ? 'Update Category' : 'Create Category'}</Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* Delete Category Confirmation */}
      <Dialog open={!!deleteTarget} onOpenChange={(open) => !open && setDeleteTarget(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete Category</DialogTitle>
            <DialogDescription>
              {deleteTarget && deleteTarget.itemCount > 0
                ? `"${deleteTarget.name}" currently has ${deleteTarget.itemCount} food item(s). Reassign or delete those items before deleting this category.`
                : `Are you sure you want to delete "${deleteTarget?.name}"? This action cannot be undone in the current session.`}
            </DialogDescription>
          </DialogHeader>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setDeleteTarget(null)}>
              Cancel
            </Button>
            <Button variant="destructive" onClick={handleConfirmDelete}>
              Confirm Delete
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
