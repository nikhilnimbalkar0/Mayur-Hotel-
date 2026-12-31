import { useCallback, useState } from 'react';
import { Plus, ShieldAlert, Trash2 } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { useAsyncData } from '@/hooks/useAsyncData';
import { foodService, inventoryService } from '@/services';
import { useUIStore } from '@/stores/useUIStore';
import type { InventoryItem, RecipeIngredient } from '@/types';

export function RecipeMappingTab({ inventoryItems }: { inventoryItems: InventoryItem[] }) {
  const addToast = useUIStore((s) => s.addToast);
  const fetchRecipes = useCallback(() => inventoryService.getFoodRecipes(), []);
  const fetchFoods = useCallback(() => foodService.getFoodItems(), []);

  const { data: recipes, reload } = useAsyncData(fetchRecipes, []);
  const { data: foods } = useAsyncData(fetchFoods, []);

  const [selectedFoodId, setSelectedFoodId] = useState('food-1');
  const [ingredients, setIngredients] = useState<RecipeIngredient[]>([]);

  const handleLoadFood = (foodId: string) => {
    setSelectedFoodId(foodId);
    const existing = recipes.find((r) => r.foodItemId === foodId);
    setIngredients(existing ? [...existing.ingredients] : []);
  };

  const addRow = () => {
    const firstInv = inventoryItems[0];
    if (!firstInv) return;
    setIngredients((prev) => [
      ...prev,
      {
        inventoryItemId: firstInv.id,
        itemName: firstInv.name,
        unit: firstInv.unit,
        quantityPerServing: 0.1,
      },
    ]);
  };

  const handleSave = async () => {
    const food = foods.find((f) => f.id === selectedFoodId);
    if (!food) return;
    await inventoryService.saveFoodRecipe(food.id, food.name, ingredients);
    addToast({ title: `Saved recipe mapping for ${food.name}`, variant: 'success' });
    reload();
  };

  return (
    <div className="space-y-4">
      <div className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50/70 px-4 py-3 text-xs text-amber-950">
        <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-[#9A3412]" />
        <span>
          <strong>Optional Recipe Preparation Model:</strong> Auto-deduction from POS orders is <strong>disabled</strong> by default (`autoDeductEnabled: false`). Future phases will only deduct stock when complete recipe mappings and an explicit policy are enabled.
        </span>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="p-4 space-y-3">
          <h3 className="text-sm font-semibold text-[#1C1917]">Configure Food Recipe Mapping</h3>
          <div className="flex gap-2">
            <select
              aria-label="Select food item"
              value={selectedFoodId}
              onChange={(e) => handleLoadFood(e.target.value)}
              className="h-9 flex-1 rounded-lg border border-[#D6D3D1] bg-white px-3 text-xs"
            >
              {foods.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.name} ({f.sku})
                </option>
              ))}
            </select>
            <Button size="sm" variant="outline" onClick={addRow}>
              <Plus className="h-3.5 w-3.5" />
              Add Ingredient
            </Button>
          </div>

          <div className="space-y-2">
            {ingredients.map((ing, idx) => (
              <div key={idx} className="grid grid-cols-12 gap-2 items-center text-xs">
                <select
                  value={ing.inventoryItemId}
                  onChange={(e) => {
                    const inv = inventoryItems.find((i) => i.id === e.target.value);
                    if (!inv) return;
                    setIngredients((prev) =>
                      prev.map((row, i) =>
                        i === idx
                          ? { ...row, inventoryItemId: inv.id, itemName: inv.name, unit: inv.unit }
                          : row
                      )
                    );
                  }}
                  className="col-span-6 h-8 rounded-lg border border-[#D6D3D1] bg-white px-2"
                >
                  {inventoryItems.map((inv) => (
                    <option key={inv.id} value={inv.id}>
                      {inv.name} ({inv.unit})
                    </option>
                  ))}
                </select>
                <Input
                  type="number"
                  step="0.01"
                  min={0.01}
                  value={ing.quantityPerServing}
                  onChange={(e) =>
                    setIngredients((prev) =>
                      prev.map((row, i) =>
                        i === idx ? { ...row, quantityPerServing: Number(e.target.value) || 0 } : row
                      )
                    )
                  }
                  className="col-span-3 h-8 text-xs"
                />
                <span className="col-span-2 text-[#78716C]">{ing.unit}/srv</span>
                <button
                  type="button"
                  onClick={() => setIngredients((prev) => prev.filter((_, i) => i !== idx))}
                  className="col-span-1 text-[#78716C] hover:text-red-700 cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>

          <Button size="sm" onClick={handleSave}>
            Save Recipe Mapping
          </Button>
        </Card>

        <Card className="p-4 space-y-3">
          <h3 className="text-sm font-semibold text-[#1C1917]">
            Mapped Recipes ({recipes.length})
          </h3>
          <div className="space-y-2.5 text-xs">
            {recipes.map((r) => (
              <div key={r.foodItemId} className="rounded-lg border border-[#E7E5E4] p-3 space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-[#1C1917]">{r.foodItemName}</span>
                  <Badge variant="default">Auto-deduct: Off</Badge>
                </div>
                <ul className="space-y-0.5 text-[11px] text-[#57534E]">
                  {r.ingredients.map((ing) => (
                    <li key={ing.inventoryItemId}>
                      • {ing.itemName}: {ing.quantityPerServing} {ing.unit} per serving
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </Card>
      </div>
    </div>
  );
}
