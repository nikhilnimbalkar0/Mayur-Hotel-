import { Link } from 'react-router-dom';
import { Award, PackageCheck } from 'lucide-react';
import { EmptyState } from '@/components/common/EmptyState';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import type { InventoryAlertSummary, PopularFoodRank } from '@/features/dashboard/types';
import { formatINR } from '@/utils/format';

interface InventoryAndPopularGridProps {
  inventoryAlerts: InventoryAlertSummary;
  popularFoods: PopularFoodRank[];
}

export function InventoryAndPopularGrid({
  inventoryAlerts,
  popularFoods,
}: InventoryAndPopularGridProps) {
  return (
    <div className="grid gap-6 lg:grid-cols-2">
      {/* Inventory Alerts */}
      <Card>
        <CardHeader className="flex flex-row items-start justify-between">
          <div>
            <CardTitle className="flex items-center gap-2">
              <PackageCheck className="h-4 w-4 text-[#9A3412]" />
              Inventory Alerts
            </CardTitle>
            <CardDescription>
              {inventoryAlerts.outOfStockItems.length} out of stock •{' '}
              {inventoryAlerts.lowStockItems.length} low stock
            </CardDescription>
          </div>
          <div className="flex gap-3 text-xs font-medium text-[#9A3412]">
            <Link to="/manager/inventory" className="hover:underline">
              Inventory
            </Link>
            <Link to="/manager/purchases" className="hover:underline">
              Purchases
            </Link>
          </div>
        </CardHeader>
        <CardContent>
          <Tabs defaultValue="purchase">
            <TabsList className="flex-wrap h-auto">
              <TabsTrigger value="purchase">
                Needs Purchase ({inventoryAlerts.itemsRequiringPurchase.length})
              </TabsTrigger>
              <TabsTrigger value="out">
                Out of Stock ({inventoryAlerts.outOfStockItems.length})
              </TabsTrigger>
              <TabsTrigger value="low">
                Low Stock ({inventoryAlerts.lowStockItems.length})
              </TabsTrigger>
              <TabsTrigger value="recent">Recently Updated</TabsTrigger>
            </TabsList>

            {(
              [
                { key: 'purchase', list: inventoryAlerts.itemsRequiringPurchase },
                { key: 'out', list: inventoryAlerts.outOfStockItems },
                { key: 'low', list: inventoryAlerts.lowStockItems },
                { key: 'recent', list: inventoryAlerts.recentlyUpdatedItems },
              ] as const
            ).map((tab) => (
              <TabsContent key={tab.key} value={tab.key}>
                {tab.list.length === 0 ? (
                  <EmptyState
                    title="No items in this view"
                    description="All monitored stock items are above minimum thresholds."
                  />
                ) : (
                  <div className="divide-y divide-[#F3F0EA]">
                    {tab.list.map((item) => (
                      <div key={item.id} className="flex items-center justify-between py-2.5 text-xs">
                        <div>
                          <p className="font-medium text-[#1C1917]">{item.name}</p>
                          <p className="text-[11px] text-[#78716C]">
                            Min: {item.reorderLevel} {item.unit} • {item.supplierName}
                          </p>
                        </div>
                        <Badge
                          variant={
                            item.currentStock === 0
                              ? 'danger'
                              : item.currentStock <= item.reorderLevel
                                ? 'warning'
                                : 'success'
                          }
                        >
                          {item.currentStock} {item.unit}
                        </Badge>
                      </div>
                    ))}
                  </div>
                )}
              </TabsContent>
            ))}
          </Tabs>
        </CardContent>
      </Card>

      {/* Popular Food Items */}
      <Card>
        <CardHeader className="flex flex-row items-start justify-between">
          <div>
            <CardTitle className="flex items-center gap-2">
              <Award className="h-4 w-4 text-[#9A3412]" />
              Popular Food Items
            </CardTitle>
            <CardDescription>
              Calculated from valid non-cancelled demo order items
            </CardDescription>
          </div>
          <Link to="/manager/food" className="text-xs font-medium text-[#9A3412] hover:underline">
            Menu
          </Link>
        </CardHeader>
        <CardContent>
          {popularFoods.length === 0 ? (
            <EmptyState
              title="No food sales in selected range"
              description="Try expanding the date filter to view item popularity."
            />
          ) : (
            <div className="divide-y divide-[#F3F0EA]">
              {popularFoods.map((food) => (
                <div key={food.foodItemId} className="flex items-center justify-between py-2.5 text-xs">
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#F3F0EA] text-[11px] font-bold text-[#9A3412]">
                      #{food.rank}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate font-semibold text-[#1C1917]">{food.name}</p>
                      <p className="text-[11px] text-[#78716C]">{food.categoryName}</p>
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="font-semibold text-[#1C1917] tabular-nums">
                      {formatINR(food.revenueGenerated)}
                    </p>
                    <p className="text-[11px] text-[#57534E] tabular-nums">
                      {food.quantitySold} sold
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
