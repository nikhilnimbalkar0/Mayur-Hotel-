import type { DietaryType, FoodCategory, FoodItem } from '@/types';

export interface FoodSummaryMetrics {
  totalItems: number;
  activeItems: number;
  inactiveItems: number;
  availableItems: number;
  unavailableItems: number;
  totalCategories: number;
}

export type FoodSortKey = 'name' | 'price-asc' | 'price-desc' | 'popularity';

export interface FoodListFilters {
  search: string;
  categoryId: string;
  dietary: 'all' | DietaryType;
  availability: 'all' | 'available' | 'unavailable';
  activeStatus: 'all' | 'active' | 'inactive';
  sortBy: FoodSortKey;
}

export function calculateFoodSummary(
  items: FoodItem[],
  categories: FoodCategory[]
): FoodSummaryMetrics {
  return {
    totalItems: items.length,
    activeItems: items.filter((i) => i.isActive).length,
    inactiveItems: items.filter((i) => !i.isActive).length,
    availableItems: items.filter((i) => i.isAvailable).length,
    unavailableItems: items.filter((i) => !i.isAvailable).length,
    totalCategories: categories.length,
  };
}

export interface FoodFormValidationInput {
  name: string;
  sku: string;
  categoryId: string;
  price: number;
  gstPercent: number;
  prepTimeMinutes: number;
}

export function validateFoodForm(
  input: FoodFormValidationInput,
  existingItems: FoodItem[],
  editingId?: string
): { valid: boolean; errors: Record<string, string> } {
  const errors: Record<string, string> = {};

  if (!input.name.trim()) {
    errors.name = 'Food name is required.';
  }
  const skuNorm = input.sku.trim().toLowerCase();
  if (!skuNorm) {
    errors.sku = 'SKU / Item Code is required.';
  } else if (
    existingItems.some((i) => i.id !== editingId && i.sku.trim().toLowerCase() === skuNorm)
  ) {
    errors.sku = `SKU "${input.sku.trim()}" already exists.`;
  }

  if (!input.categoryId) {
    errors.categoryId = 'Category is required.';
  }
  if (!Number.isFinite(input.price) || input.price <= 0) {
    errors.price = 'Selling price must be greater than zero.';
  }
  if (!Number.isFinite(input.gstPercent) || input.gstPercent < 0 || input.gstPercent > 28) {
    errors.gstPercent = 'GST must be between 0% and 28%.';
  }
  if (!Number.isFinite(input.prepTimeMinutes) || input.prepTimeMinutes < 1 || input.prepTimeMinutes > 180) {
    errors.prepTimeMinutes = 'Preparation time must be between 1 and 180 minutes.';
  }

  return { valid: Object.keys(errors).length === 0, errors };
}

export interface CategoryFormValidationInput {
  name: string;
  sortOrder: number;
}

export function validateCategoryForm(
  input: CategoryFormValidationInput,
  existingCategories: FoodCategory[],
  editingId?: string
): { valid: boolean; errors: Record<string, string> } {
  const errors: Record<string, string> = {};
  const nameNorm = input.name.trim().toLowerCase();

  if (!nameNorm) {
    errors.name = 'Category name is required.';
  } else if (
    existingCategories.some(
      (c) => c.id !== editingId && c.name.trim().toLowerCase() === nameNorm
    )
  ) {
    errors.name = `Category "${input.name.trim()}" already exists.`;
  }

  if (!Number.isFinite(input.sortOrder) || input.sortOrder < 1) {
    errors.sortOrder = 'Display order must be 1 or greater.';
  }

  return { valid: Object.keys(errors).length === 0, errors };
}

export function filterAndSortFoodItems(
  items: FoodItem[],
  filters: FoodListFilters
): FoodItem[] {
  const q = filters.search.trim().toLowerCase();
  const filtered = items.filter((item) => {
    if (q) {
      const match =
        item.name.toLowerCase().includes(q) ||
        item.sku.toLowerCase().includes(q) ||
        item.categoryName.toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q);
      if (!match) return false;
    }
    if (filters.categoryId !== 'all' && item.categoryId !== filters.categoryId) return false;
    if (filters.dietary !== 'all' && item.dietary !== filters.dietary) return false;
    if (filters.availability === 'available' && !item.isAvailable) return false;
    if (filters.availability === 'unavailable' && item.isAvailable) return false;
    if (filters.activeStatus === 'active' && !item.isActive) return false;
    if (filters.activeStatus === 'inactive' && item.isActive) return false;
    return true;
  });

  return [...filtered].sort((a, b) => {
    if (filters.sortBy === 'price-asc') return a.price - b.price;
    if (filters.sortBy === 'price-desc') return b.price - a.price;
    if (filters.sortBy === 'popularity') {
      return (b.popularityScore ?? 0) - (a.popularityScore ?? 0);
    }
    return a.name.localeCompare(b.name);
  });
}

export function filterCategories(
  categories: FoodCategory[],
  search: string,
  statusFilter: 'all' | 'active' | 'inactive'
): FoodCategory[] {
  const q = search.trim().toLowerCase();
  return categories
    .filter((cat) => {
      if (q) {
        const match =
          cat.name.toLowerCase().includes(q) || cat.description.toLowerCase().includes(q);
        if (!match) return false;
      }
      if (statusFilter === 'active' && !cat.isActive) return false;
      if (statusFilter === 'inactive' && cat.isActive) return false;
      return true;
    })
    .sort((a, b) => a.sortOrder - b.sortOrder);
}
