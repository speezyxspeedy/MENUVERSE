import React, { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Download } from 'lucide-react';
import { exportRowsToCsv, formatMoney } from '../lib/pricing';
import {
  MenuCategory,
  MenuItem,
  OrderRecord,
  QrScanEvent,
  Restaurant,
} from '../types/menuverse';

interface AnalyticsPanelProps {
  restaurant: Restaurant;
  categories: MenuCategory[];
  menuItems: MenuItem[];
  orders: OrderRecord[];
  scans: QrScanEvent[];
}

export const AnalyticsPanel: React.FC<AnalyticsPanelProps> = ({
  restaurant,
  categories,
  menuItems,
  orders,
  scans,
}) => {
  const [range, setRange] = useState<'7d' | '30d' | 'all'>('7d');

  const cutoffMs = useMemo(() => {
    if (range === 'all') return 0;
    const d = new Date();
    d.setDate(d.getDate() - (range === '7d' ? 7 : 30));
    return d.getTime();
  }, [range]);

  const filteredOrders = useMemo(
    () => orders.filter((o) => new Date(o.createdAt).getTime() >= cutoffMs),
    [orders, cutoffMs]
  );

  const filteredScans = useMemo(
    () => scans.filter((s) => new Date(s.createdAt).getTime() >= cutoffMs),
    [scans, cutoffMs]
  );

  const stats = useMemo(() => {
    const completed = filteredOrders.filter((o) => o.status === 'completed');
    const recordedRevenue = completed.reduce((sum, o) => sum + o.total, 0);
    const placedOrdersValue = filteredOrders
      .filter((o) => o.status !== 'cancelled')
      .reduce((sum, o) => sum + o.total, 0);
    const avgOrder = completed.length > 0 ? recordedRevenue / completed.length : 0;
    const uniqueSessions = new Set(filteredScans.map((s) => s.sessionKey)).size;
    return {
      totalScans: filteredScans.length,
      uniqueSessions,
      placedOrders: filteredOrders.length,
      completedOrders: completed.length,
      recordedRevenue,
      placedOrdersValue,
      avgOrder,
    };
  }, [filteredOrders, filteredScans]);

  const dailyRevenueData = useMemo(() => {
    const buckets = new Map<string, { day: string; revenue: number; orders: number }>();
    for (const o of filteredOrders) {
      if (o.status === 'cancelled') continue;
      const d = new Date(o.createdAt);
      const label = d.toLocaleDateString('en-IN', { month: 'short', day: 'numeric' });
      const prev = buckets.get(label) || { day: label, revenue: 0, orders: 0 };
      prev.revenue += o.status === 'completed' ? o.total : 0;
      prev.orders += 1;
      buckets.set(label, prev);
    }
    return Array.from(buckets.values());
  }, [filteredOrders]);

  const dishStats = useMemo(() => {
    const counts = new Map<string, { name: string; qty: number; revenue: number; views: number }>();
    for (const item of menuItems) {
      counts.set(item.id, { name: item.name, qty: 0, revenue: 0, views: item.views });
    }
    for (const o of filteredOrders) {
      if (o.status === 'cancelled') continue;
      for (const li of o.items) {
        const entry = counts.get(li.itemId) || { name: li.name, qty: 0, revenue: 0, views: 0 };
        entry.qty += li.quantity;
        entry.revenue += li.lineTotal;
        counts.set(li.itemId, entry);
      }
    }
    const all = Array.from(counts.values());
    return {
      bestsellers: [...all].sort((a, b) => b.qty - a.qty).slice(0, 5),
      leastOrdered: [...all].sort((a, b) => a.qty - b.qty).slice(0, 5),
      mostViewed: [...all].sort((a, b) => b.views - a.views).slice(0, 5),
    };
  }, [menuItems, filteredOrders]);

  const categoryPerformance = useMemo(() => {
    const catMap = new Map(categories.map((c) => [c.id, c.name]));
    const perf = new Map<string, { category: string; revenue: number; qty: number }>();
    for (const o of filteredOrders) {
      if (o.status === 'cancelled') continue;
      for (const li of o.items) {
        const name = catMap.get(li.categoryId) || 'Other';
        const prev = perf.get(name) || { category: name, revenue: 0, qty: 0 };
        prev.revenue += li.lineTotal;
        prev.qty += li.quantity;
        perf.set(name, prev);
      }
    }
    return Array.from(perf.values()).sort((a, b) => b.revenue - a.revenue);
  }, [categories, filteredOrders]);

  const tableActivity = useMemo(() => {
    const map = new Map<string, { table: string; orders: number; revenue: number }>();
    for (const o of filteredOrders) {
      const tbl = o.tableNumber || 'Unspecified';
      const prev = map.get(tbl) || { table: tbl, orders: 0, revenue: 0 };
      prev.orders += 1;
      prev.revenue += o.status === 'completed' ? o.total : 0;
      map.set(tbl, prev);
    }
    return Array.from(map.values()).sort((a, b) => b.orders - a.orders);
  }, [filteredOrders]);

  const handleExportCsv = () => {
    exportRowsToCsv(
      `${restaurant.slug}-orders-${range}.csv`,
      ['Order Number', 'Date', 'Table', 'Status', 'Payment Status', 'Subtotal', 'Discount', 'Total'],
      filteredOrders.map((o) => [
        o.orderNumber,
        new Date(o.createdAt).toISOString(),
        o.tableNumber || '',
        o.status,
        o.paymentStatus,
        o.subtotal,
        o.discountAmount,
        o.total,
      ])
    );
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-semibold text-zinc-900">Analytics</h2>
          <p className="mt-1 text-sm text-zinc-600">
            Menu views, placed orders, completed orders, and recorded revenue separated clearly.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <div className="flex items-center gap-1 rounded-lg bg-zinc-100 p-1">
            {(
              [
                ['7d', '7 Days'],
                ['30d', '30 Days'],
                ['all', 'All Time'],
              ] as const
            ).map(([id, lbl]) => (
              <button
                key={id}
                onClick={() => setRange(id)}
                className={`rounded-md px-3 py-1.5 text-xs font-medium cursor-pointer ${
                  range === id ? 'bg-white text-zinc-900 shadow-sm' : 'text-zinc-600'
                }`}
              >
                {lbl}
              </button>
            ))}
          </div>
          <button
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-300 bg-white px-3.5 py-2 text-xs font-medium text-zinc-800 hover:bg-zinc-50 cursor-pointer"
          >
            <Download className="h-3.5 w-3.5" />
            Export CSV
          </button>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-6">
        {[
          { label: 'Menu Scans', value: stats.totalScans.toString() },
          { label: 'Unique Sessions', value: stats.uniqueSessions.toString() },
          { label: 'Placed Orders', value: stats.placedOrders.toString() },
          { label: 'Completed Orders', value: stats.completedOrders.toString() },
          { label: 'Recorded Revenue', value: formatMoney(stats.recordedRevenue, restaurant.currency) },
          { label: 'Avg Order Value', value: formatMoney(stats.avgOrder, restaurant.currency) },
        ].map((kpi) => (
          <div key={kpi.label} className="rounded-xl border border-zinc-200 bg-white p-4">
            <p className="text-xs text-zinc-500">{kpi.label}</p>
            <p className="mt-2 font-display text-xl font-semibold text-zinc-900 tabular-nums">
              {kpi.value}
            </p>
          </div>
        ))}
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="rounded-xl border border-zinc-200 bg-white p-6">
          <h3 className="font-display text-base font-semibold text-zinc-900">
            Completed Order Revenue
          </h3>
          {dailyRevenueData.length === 0 ? (
            <p className="py-16 text-center text-sm text-zinc-500">
              No completed orders in this period yet.
            </p>
          ) : (
            <div className="mt-4 h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={dailyRevenueData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E4E4E7" />
                  <XAxis dataKey="day" tick={{ fontSize: 12, fill: '#71717A' }} />
                  <YAxis tick={{ fontSize: 12, fill: '#71717A' }} />
                  <Tooltip />
                  <Bar dataKey="revenue" fill="#0F766E" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <div className="rounded-xl border border-zinc-200 bg-white p-6">
          <h3 className="font-display text-base font-semibold text-zinc-900">
            Category Performance
          </h3>
          {categoryPerformance.length === 0 ? (
            <p className="py-16 text-center text-sm text-zinc-500">
              Category revenue will populate as guests place orders.
            </p>
          ) : (
            <div className="mt-4 h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={categoryPerformance} layout="vertical">
                  <CartesianGrid strokeDasharray="3 3" stroke="#E4E4E7" />
                  <XAxis type="number" tick={{ fontSize: 12, fill: '#71717A' }} />
                  <YAxis
                    type="category"
                    dataKey="category"
                    width={120}
                    tick={{ fontSize: 12, fill: '#3F3F46' }}
                  />
                  <Tooltip />
                  <Bar dataKey="revenue" fill="#18181B" radius={[0, 4, 4, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </div>

      {/* Dish Rankings */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="rounded-xl border border-zinc-200 bg-white p-6">
          <h3 className="text-sm font-semibold text-zinc-900">Bestselling Dishes</h3>
          <div className="mt-4 divide-y divide-zinc-100 text-sm">
            {dishStats.bestsellers.map((d) => (
              <div key={d.name} className="flex justify-between py-2.5 gap-2">
                <span className="truncate text-zinc-700">{d.name}</span>
                <span className="shrink-0 font-medium text-zinc-900 tabular-nums">{d.qty} sold</span>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-xl border border-zinc-200 bg-white p-6">
          <h3 className="text-sm font-semibold text-zinc-900">Most Viewed Dishes</h3>
          <div className="mt-4 divide-y divide-zinc-100 text-sm">
            {dishStats.mostViewed.map((d) => (
              <div key={d.name} className="flex justify-between py-2.5 gap-2">
                <span className="truncate text-zinc-700">{d.name}</span>
                <span className="shrink-0 font-medium text-zinc-900 tabular-nums">{d.views} views</span>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-xl border border-zinc-200 bg-white p-6">
          <h3 className="text-sm font-semibold text-zinc-900">Least Ordered Dishes</h3>
          <div className="mt-4 divide-y divide-zinc-100 text-sm">
            {dishStats.leastOrdered.map((d) => (
              <div key={d.name} className="flex justify-between py-2.5 gap-2">
                <span className="truncate text-zinc-700">{d.name}</span>
                <span className="shrink-0 text-zinc-500 tabular-nums">{d.qty} sold</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Table Activity */}
      <div className="rounded-xl border border-zinc-200 bg-white overflow-hidden">
        <div className="border-b border-zinc-200 px-6 py-4">
          <h3 className="text-sm font-semibold text-zinc-900">Table-Wise Order Activity</h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-zinc-200 bg-zinc-50 text-xs text-zinc-500">
              <tr>
                <th className="px-6 py-3 font-medium">Table</th>
                <th className="px-6 py-3 font-medium text-right">Placed Orders</th>
                <th className="px-6 py-3 font-medium text-right">Completed Revenue</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100">
              {tableActivity.length === 0 ? (
                <tr>
                  <td colSpan={3} className="px-6 py-8 text-center text-zinc-500">
                    No table activity recorded yet.
                  </td>
                </tr>
              ) : (
                tableActivity.map((row) => (
                  <tr key={row.table} className="hover:bg-zinc-50">
                    <td className="px-6 py-3 font-medium text-zinc-900">{row.table}</td>
                    <td className="px-6 py-3 text-right tabular-nums text-zinc-700">
                      {row.orders}
                    </td>
                    <td className="px-6 py-3 text-right tabular-nums font-medium text-zinc-900">
                      {formatMoney(row.revenue, restaurant.currency)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
