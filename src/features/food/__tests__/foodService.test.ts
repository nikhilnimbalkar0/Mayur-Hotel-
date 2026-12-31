import { describe, expect, it } from 'vitest';
import { DEMO_CATEGORIES, DEMO_FOOD_ITEMS } from '@/data/demoData';
import { foodService } from '@/services';
import {
  calculateFoodSummary,
  filterAndSortFoodItems,
  validateCategoryForm,
  validateFoodForm,
} from '../utils';

describe('Food & Category Utilities', () => {
  it('computes accurate summary counts from demo data', () => {
    const summary = calculateFoodSummary(DEMO_FOOD_ITEMS, DEMO_CATEGORIES);
    expect(summary.totalItems).toBe(21);
    expect(summary.activeItems).toBe(20);
    expect(summary.inactiveItems).toBe(1);
    expect(summary.availableItems).toBe(20);
    expect(summary.unavailableItems).toBe(1);
    expect(summary.totalCategories).toBe(6);
  });

  it('validates food form rules and prevents duplicate SKUs', () => {
    const invalid = validateFoodForm(
      {
        name: '',
        sku: 'MH-ST-001',
        categoryId: '',
        price: 0,
        gstPercent: 40,
        prepTimeMinutes: 0,
      },
      DEMO_FOOD_ITEMS
    );
    expect(invalid.valid).toBe(false);
    expect(invalid.errors.name).toBeDefined();
    expect(invalid.errors.sku).toContain('already exists');
    expect(invalid.errors.price).toBeDefined();
    expect(invalid.errors.gstPercent).toBeDefined();
    expect(invalid.errors.prepTimeMinutes).toBeDefined();

    const validEdit = validateFoodForm(
      {
        name: 'Paneer Tikka Angara',
        sku: 'MH-ST-001',
        categoryId: 'cat-starters',
        price: 350,
        gstPercent: 5,
        prepTimeMinutes: 16,
      },
      DEMO_FOOD_ITEMS,
      'food-1'
    );
    expect(validEdit.valid).toBe(true);
  });

  it('validates category form rules and prevents duplicate category names', () => {
    const dup = validateCategoryForm(
      { name: 'main course', sortOrder: 1 },
      DEMO_CATEGORIES
    );
    expect(dup.valid).toBe(false);
    expect(dup.errors.name).toContain('already exists');
  });

  it('filters and sorts food items by dietary, availability, and price', () => {
    const eggOnly = filterAndSortFoodItems(DEMO_FOOD_ITEMS, {
      search: '',
      categoryId: 'all',
      dietary: 'egg',
      availability: 'all',
      activeStatus: 'all',
      sortBy: 'name',
    });
    expect(eggOnly).toHaveLength(1);
    expect(eggOnly[0].name).toBe('Masala Egg Bhurji');

    const sortedHigh = filterAndSortFoodItems(DEMO_FOOD_ITEMS, {
      search: '',
      categoryId: 'all',
      dietary: 'all',
      availability: 'available',
      activeStatus: 'active',
      sortBy: 'price-desc',
    });
    expect(sortedHigh[0].price).toBeGreaterThanOrEqual(sortedHigh[1].price);
  });
});

describe('Mock Food & Category Service Operations', () => {
  it('prevents deleting a category that still has food items, and allows deleting an empty category', async () => {
    await expect(foodService.deleteCategory('cat-starters')).rejects.toThrow(
      /Cannot delete category/
    );

    const createdCat = await foodService.createCategory({
      name: 'Seasonal Specials Test',
      description: 'Temporary test category',
      sortOrder: 9,
      isActive: true,
    });
    expect(createdCat.name).toBe('Seasonal Specials Test');

    await expect(foodService.deleteCategory(createdCat.id)).resolves.toBeUndefined();
  });

  it('supports creating, updating, toggling availability/active, and deleting a food item', async () => {
    const created = await foodService.createFoodItem({
      sku: 'MH-TST-999',
      name: 'Test Saffron Kheer',
      categoryId: 'cat-desserts',
      categoryName: 'Desserts',
      description: 'Test dessert',
      price: 190,
      dietary: 'veg',
      spiceLevel: 'mild',
      prepTimeMinutes: 10,
      isAvailable: true,
      isActive: true,
      gstPercent: 5,
      tags: ['Test'],
      variants: [{ id: 'v1', name: 'Small', additionalPrice: 0, isActive: true }],
      addOns: [{ id: 'a1', name: 'Extra Nuts', additionalPrice: 30, isActive: true }],
    });

    expect(created.sku).toBe('MH-TST-999');

    const updated = await foodService.updateFoodItem(created.id, { price: 210 });
    expect(updated?.price).toBe(210);

    const unavail = await foodService.updateFoodAvailability(created.id, false);
    expect(unavail?.isAvailable).toBe(false);

    const inactive = await foodService.updateFoodActiveStatus(created.id, false);
    expect(inactive?.isActive).toBe(false);

    await foodService.deleteFoodItem(created.id);
    const afterDelete = await foodService.getFoodItemById(created.id);
    expect(afterDelete).toBeUndefined();
  });
});
