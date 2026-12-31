import { useCallback, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertCircle, ArrowRight, Calendar, RefreshCw } from 'lucide-react';
import { LoadingState } from '@/components/common/LoadingState';
import { PageHeader } from '@/components/common/PageHeader';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { DashboardKpiGrid } from '@/features/dashboard/components/DashboardKpiGrid';
import { InventoryAndPopularGrid } from '@/features/dashboard/components/InventoryAndPopularGrid';
import { OperationalOverviewGrid } from '@/features/dashboard/components/OperationalOverviewGrid';
import { RecentOrdersAndActivity } from '@/features/dashboard/components/RecentOrdersAndActivity';
import { RevenueAnalyticsSection } from '@/features/dashboard/components/RevenueAnalyticsSection';
import { resolveDateRange } from '@/features/dashboard/calculations';
import type { DashboardPayload, DateFilterPreset } from '@/features/dashboard/types';
import { useAsyncData } from '@/hooks/useAsyncData';
import { dashboardService } from '@/services';
import { useUIStore } from '@/stores/useUIStore';
import { cn } from '@/utils/cn';

const PRESETS: { key: DateFilterPreset; label: string }[] = [
  { key: 'today', label: 'Today' },
  { key: '7d', label: 'Last 7 Days' },
  { key: '30d', label: 'Last 30 Days' },
  { key: 'month', label: 'This Month' },
  { key: 'custom', label: 'Custom Range' },
];

export function DashboardPage() {
  const addToast = useUIStore((s) => s.addToast);
  const [preset, setPreset] = useState<DateFilterPreset>('7d');
  const [customStart, setCustomStart] = useState('2026-12-24');
  const [customEnd, setCustomEnd] = useState('2026-12-30');

  const dateRange = useMemo(
    () => resolveDateRange(preset, customStart, customEnd),
    [preset, customStart, customEnd]
  );

  const fetchDashboard = useCallback(
    () => dashboardService.getDashboardData(dateRange),
    [dateRange]
  );

  const { data, loading, error, reload } = useAsyncData<DashboardPayload | null>(
    fetchDashboard,
    null
  );

  const handleRefresh = () => {
    reload();
    addToast({ title: 'Dashboard refreshed', description: 'Synced with local demo records.' });
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Admin Dashboard"
        description="Operational, financial, and kitchen overview for Mayur Hotel & Kitchen (Demo Data)."
        breadcrumbs={[{ label: 'Manager' }, { label: 'Dashboard' }]}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="outline" onClick={handleRefresh} disabled={loading}>
              <RefreshCw className={cn('h-4 w-4', loading && 'animate-spin')} />
              Refresh
            </Button>
            <Button asChild>
              <Link to="/manager/pos">
                Open POS Terminal
                <ArrowRight className="h-4 w-4" />
              </Link>
            </Button>
          </div>
        }
      />

      {/* Date Filter Bar */}
      <Card className="p-3.5">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="mr-1 inline-flex items-center gap-1.5 text-xs font-semibold text-[#57534E]">
              <Calendar className="h-3.5 w-3.5 text-[#9A3412]" />
              Period:
            </span>
            {PRESETS.map((p) => {
              const isActive = preset === p.key;
              return (
                <button
                  key={p.key}
                  type="button"
                  aria-pressed={isActive}
                  onClick={() => setPreset(p.key)}
                  className={cn(
                    'inline-flex h-8 items-center justify-center rounded-md px-3 text-xs font-medium transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#9A3412] focus-visible:ring-offset-1',
                    isActive
                      ? 'bg-[#9A3412] text-white hover:bg-[#7C2D12] shadow-xs'
                      : 'border border-[#D6D3D1] bg-white text-[#1C1917] hover:bg-[#F3F0EA]'
                  )}
                >
                  {p.label}
                </button>
              );
            })}
          </div>

          {preset === 'custom' ? (
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <Input
                type="date"
                aria-label="Start date"
                value={customStart}
                onChange={(e) => setCustomStart(e.target.value)}
                className="w-36 h-8 text-xs"
              />
              <span className="text-[#78716C]">to</span>
              <Input
                type="date"
                aria-label="End date"
                value={customEnd}
                onChange={(e) => setCustomEnd(e.target.value)}
                className="w-36 h-8 text-xs"
              />
            </div>
          ) : (
            <span className="text-xs text-[#78716C]">
              Showing demo records from <strong>{dateRange.startDate}</strong> to{' '}
              <strong>{dateRange.endDate}</strong>
            </span>
          )}
        </div>
      </Card>

      {/* Error State */}
      {error && (
        <Card className="border-red-200 bg-red-50/70 p-4">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-sm text-red-800">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
            <Button size="sm" variant="outline" onClick={reload}>
              Retry
            </Button>
          </div>
        </Card>
      )}

      {/* Main Dashboard Sections */}
      {loading && !data ? (
        <LoadingState rows={6} />
      ) : data ? (
        <>
          <DashboardKpiGrid kpis={data.kpis} />

          <RevenueAnalyticsSection
            series={data.revenueSeries}
            paymentDistribution={data.paymentDistribution}
          />

          <OperationalOverviewGrid
            orderOverview={data.orderOverview}
            paymentOverview={data.paymentOverview}
            kitchenOverview={data.kitchenOverview}
          />

          <InventoryAndPopularGrid
            inventoryAlerts={data.inventoryAlerts}
            popularFoods={data.popularFoods}
          />

          <RecentOrdersAndActivity
            orders={data.filteredOrders}
            activities={data.activities}
            loading={loading}
          />
        </>
      ) : null}
    </div>
  );
}
