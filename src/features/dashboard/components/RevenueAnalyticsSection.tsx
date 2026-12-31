import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { EmptyState } from '@/components/common/EmptyState';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import type { PaymentDistributionPoint, RevenueSeriesPoint } from '@/features/dashboard/types';
import { formatINR } from '@/utils/format';

const PIE_COLORS = ['#15803D', '#9A3412', '#1C1917', '#D97706'];

interface RevenueAnalyticsSectionProps {
  series: RevenueSeriesPoint[];
  paymentDistribution: PaymentDistributionPoint[];
}

export function RevenueAnalyticsSection({
  series,
  paymentDistribution,
}: RevenueAnalyticsSectionProps) {
  return (
    <div className="grid gap-6 lg:grid-cols-3">
      <Card className="lg:col-span-2">
        <CardHeader className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle>Gross Order Value, Orders &amp; Expense Analytics</CardTitle>
            <CardDescription>
              Gross Order Value from valid non-cancelled demo orders vs recorded expenses
            </CardDescription>
          </div>
        </CardHeader>
        <CardContent>
          {series.length === 0 ? (
            <EmptyState
              title="No revenue data in this range"
              description="Adjust the date filter above to inspect other demo periods."
            />
          ) : (
            <Tabs defaultValue="rev-exp">
              <TabsList className="flex-wrap h-auto">
                <TabsTrigger value="rev-exp">Revenue vs Expenses</TabsTrigger>
                <TabsTrigger value="online-offline">Online vs Offline</TabsTrigger>
                <TabsTrigger value="orders">Order Trend</TabsTrigger>
              </TabsList>

              <TabsContent value="rev-exp">
                <div className="h-72 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={series}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#E7E5E4" vertical={false} />
                      <XAxis dataKey="label" stroke="#78716C" fontSize={12} tickLine={false} />
                      <YAxis
                        stroke="#78716C"
                        fontSize={12}
                        tickLine={false}
                        tickFormatter={(v) => `₹${Math.round(Number(v) / 1000)}k`}
                      />
                      <Tooltip formatter={(val) => formatINR(Number(val), true)} />
                      <Legend wrapperStyle={{ fontSize: '12px' }} />
                      <Bar name="Gross Order Value" dataKey="revenue" fill="#9A3412" radius={[5, 5, 0, 0]} />
                      <Bar name="Expenses" dataKey="expenses" fill="#78716C" radius={[5, 5, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </TabsContent>

              <TabsContent value="online-offline">
                <div className="h-72 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={series}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#E7E5E4" vertical={false} />
                      <XAxis dataKey="label" stroke="#78716C" fontSize={12} tickLine={false} />
                      <YAxis
                        stroke="#78716C"
                        fontSize={12}
                        tickLine={false}
                        tickFormatter={(v) => `₹${Math.round(Number(v) / 1000)}k`}
                      />
                      <Tooltip formatter={(val) => formatINR(Number(val), true)} />
                      <Legend wrapperStyle={{ fontSize: '12px' }} />
                      <Bar name="Online Pickup" dataKey="onlineRevenue" fill="#0369A1" radius={[5, 5, 0, 0]} />
                      <Bar name="Offline POS" dataKey="offlineRevenue" fill="#1C1917" radius={[5, 5, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </TabsContent>

              <TabsContent value="orders">
                <div className="h-72 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={series}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#E7E5E4" vertical={false} />
                      <XAxis dataKey="label" stroke="#78716C" fontSize={12} tickLine={false} />
                      <YAxis stroke="#78716C" fontSize={12} tickLine={false} allowDecimals={false} />
                      <Tooltip />
                      <Area
                        name="Valid Orders"
                        type="monotone"
                        dataKey="orders"
                        stroke="#9A3412"
                        fill="#FDBA74"
                        fillOpacity={0.35}
                        strokeWidth={2}
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              </TabsContent>
            </Tabs>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Payment Method Mix</CardTitle>
          <CardDescription>
            Collected payments vs pending manual UPI verification
          </CardDescription>
        </CardHeader>
        <CardContent>
          {paymentDistribution.length === 0 ? (
            <EmptyState
              title="No transactions"
              description="No demo payment records in this date range."
            />
          ) : (
            <div className="space-y-4">
              <div className="h-52 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={paymentDistribution}
                      dataKey="amount"
                      nameKey="method"
                      innerRadius={45}
                      outerRadius={75}
                      paddingAngle={3}
                    >
                      {paymentDistribution.map((entry, idx) => (
                        <Cell key={entry.method} fill={PIE_COLORS[idx % PIE_COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip formatter={(val) => formatINR(Number(val), true)} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="space-y-2">
                {paymentDistribution.map((item, idx) => (
                  <div key={item.method} className="flex items-center justify-between text-xs">
                    <span className="inline-flex items-center gap-2 text-[#57534E]">
                      <span
                        className="h-2.5 w-2.5 rounded-full"
                        style={{ backgroundColor: PIE_COLORS[idx % PIE_COLORS.length] }}
                      />
                      {item.method} ({item.count})
                    </span>
                    <span className="font-semibold text-[#1C1917] tabular-nums">
                      {formatINR(item.amount, true)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
