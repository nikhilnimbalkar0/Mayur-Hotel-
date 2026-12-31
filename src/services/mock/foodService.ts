import { DEMO_CATEGORIES, DEMO_FOOD_ITEMS } from '@/data/demoData';
import type { IFoodService } from '@/services/interfaces';
import type { FoodCategory, FoodItem } from '@/types';

let foodItemsStore: FoodItem[] = [...DEMO_FOOD_ITEMS];
let categoriesStore: FoodCategory[] = [...DEMO_CATEGORIES];

const delay = (ms = 100) => new Promise((resolve) => setTimeout(resolve, ms));

function slugify(text: string): string {
  return text
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

function syncCategoryCounts(cats: FoodCategory[], items: FoodItem[]): FoodCategory[] {
  return cats
    .map((cat) => ({
      ...cat,
      itemCount: items.filter((i) => i.categoryId === cat.id).length,
    }))
    .sort((a, b) => a.sortOrder - b.sortOrder);
}

export const mockFoodService: IFoodService = {
  async getCategories() {
    await delay();
    return syncCategoryCounts(categoriesStore, foodItemsStore);
  },

  async createCategory(input) {
    await delay(100);
    const normalized = input.name.trim().toLowerCase();
    if (!normalized) {
      throw new Error('Category name is required.');
    }
    if (categoriesStore.some((c) => c.name.trim().toLowerCase() === normalized)) {
      throw new Error(`Category "${input.name.trim()}" already exists.`);
    }
    const newCat: FoodCategory = {
      ...input,
      name: input.name.trim(),
      slug: slugify(input.name),
      id: `cat-${Date.now()}`,
      itemCount: 0,
    };
    categoriesStore = [...categoriesStore, newCat];
    return newCat;
  },

  async updateCategory(id, patch) {
    await delay(100);
    const idx = categoriesStore.findIndex((c) => c.id === id);
    if (idx === -1) return undefined;

    if (patch.name !== undefined) {
      const normalized = patch.name.trim().toLowerCase();
      if (!normalized) {
        throw new Error('Category name is required.');
      }
      if (
        categoriesStore.some(
          (c) => c.id !== id && c.name.trim().toLowerCase() === normalized
        )
      ) {
        throw new Error(`Category "${patch.name.trim()}" already exists.`);
      }
    }

    const updated: FoodCategory = {
      ...categoriesStore[idx],
      ...patch,
      name: patch.name !== undefined ? patch.name.trim() : categoriesStore[idx].name,
      slug: patch.name !== undefined ? slugify(patch.name) : categoriesStore[idx].slug,
    };

    categoriesStore = [
      ...categoriesStore.slice(0, idx),
      updated,
      ...categoriesStore.slice(idx + 1),
    ];

    if (patch.name !== undefined) {
      foodItemsStore = foodItemsStore.map((item) =>
        item.categoryId === id ? { ...item, categoryName: updated.name } : item
      );
    }

    return {
      ...updated,
      itemCount: foodItemsStore.filter((i) => i.categoryId === id).length,
    };
  },

  async deleteCategory(id) {
    await delay(100);
    const linkedCount = foodItemsStore.filter((i) => i.categoryId === id).length;
    if (linkedCount > 0) {
      throw new Error(
        `Cannot delete category with ${linkedCount} assigned food item(s). Reassign or delete those items first.`
      );
    }
    categoriesStore = categoriesStore.filter((c) => c.id !== id);
  },

  async updateCategoryStatus(id, isActive) {
    return this.updateCategory(id, { isActive });
  },

  async getFoodItems() {
    await delay();
    return [...foodItemsStore];
  },

  async getFoodItemById(id: string) {
    await delay(80);
    return foodItemsStore.find((item) => item.id === id);
  },

  async toggleAvailability(id: string) {
    const item = foodItemsStore.find((i) => i.id === id);
    if (!item) return undefined;
    return this.updateFoodAvailability(id, !item.isAvailable);
  },

  async updateFoodAvailability(id: string, isAvailable: boolean) {
    await delay(80);
    const index = foodItemsStore.findIndex((item) => item.id === id);
    if (index === -1) return undefined;
    const updated = { ...foodItemsStore[index], isAvailable };
    foodItemsStore = [
      ...foodItemsStore.slice(0, index),
      updated,
      ...foodItemsStore.slice(index + 1),
    ];
    return updated;
  },

  async updateFoodActiveStatus(id: string, isActive: boolean) {
    await delay(80);
    const index = foodItemsStore.findIndex((item) => item.id === id);
    if (index === -1) return undefined;
    const updated = { ...foodItemsStore[index], isActive };
    foodItemsStore = [
      ...foodItemsStore.slice(0, index),
      updated,
      ...foodItemsStore.slice(index + 1),
    ];
    return updated;
  },

  async createFoodItem(input) {
    await delay(100);
    const skuNorm = input.sku.trim().toLowerCase();
    if (foodItemsStore.some((i) => i.sku.trim().toLowerCase() === skuNorm)) {
      throw new Error(`SKU "${input.sku.trim()}" already exists.`);
    }
    const newItem: FoodItem = {
      ...input,
      sku: input.sku.trim().toUpperCase(),
      name: input.name.trim(),
      id: `food-${Date.now()}`,
    };
    foodItemsStore = [newItem, ...foodItemsStore];
    return newItem;
  },

  async updateFoodItem(id, patch) {
    await delay(100);
    const index = foodItemsStore.findIndex((item) => item.id === id);
    if (index === -1) return undefined;

    if (patch.sku !== undefined) {
      const skuNorm = patch.sku.trim().toLowerCase();
      if (foodItemsStore.some((i) => i.id !== id && i.sku.trim().toLowerCase() === skuNorm)) {
        throw new Error(`SKU "${patch.sku.trim()}" already exists.`);
      }
    }

    const updated: FoodItem = {
      ...foodItemsStore[index],
      ...patch,
      sku: patch.sku !== undefined ? patch.sku.trim().toUpperCase() : foodItemsStore[index].sku,
      name: patch.name !== undefined ? patch.name.trim() : foodItemsStore[index].name,
    };
    foodItemsStore = [
      ...foodItemsStore.slice(0, index),
      updated,
      ...foodItemsStore.slice(index + 1),
    ];
    return updated;
  },

  async deleteFoodItem(id) {
    await delay(100);
    foodItemsStore = foodItemsStore.filter((i) => i.id !== id);
  },
};
